extends Node
## 효과음·배경음 합성기(autoload "Sfx"). 외부 음원 없이 코드로 파형을 만든다.
## 전투·UI 시그널을 직접 받아 재생한다. 나중에 실제 음원으로 바꿀 때는 _streams만 교체.

const RATE := 22050

var _streams := {}
var _players: Array = []
var _ambient := AudioStreamPlayer.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build()
	for i in 10:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_players.append(p)
	_ambient.stream = _streams["ambient"]
	_ambient.volume_db = -14
	add_child(_ambient)
	if enabled():
		_ambient.play()
	EventBus.ui_moved.connect(play.bind("tick", -10))
	EventBus.ui_confirmed.connect(play.bind("confirm", -6))
	EventBus.action_started.connect(func(a, _s, _t, _w, _c): play("telegraph" if not a.is_ally else "tick", -8))
	EventBus.action_denied.connect(func(_a, _r): play("whiff", -12))
	EventBus.timing_judged.connect(func(_t, r, _lean): play({"perfect": "parry", "good": "tick"}.get(r, "whiff"), -4 if r == "perfect" else -8))
	EventBus.ambush_started.connect(func(_s): _ambush_sound())
	EventBus.ambush_finished.connect(func(): duck(-14.0, 2.5))
	EventBus.unit_spawned.connect(func(_u): play("roar", 2))
	EventBus.tide_rose.connect(func(_l): play("rumble", -6))
	EventBus.unit_died.connect(func(_u): play("death", -4))
	EventBus.action_resolved.connect(_on_resolved)
	EventBus.battle_ended.connect(func(v): play("victory" if v else "death", -2))


## 매복 직전: 배경음이 꺼지고 땅울림 위로 심장 소리가 점점 빨라진다.
func _ambush_sound() -> void:
	duck(-60.0, 0.6)
	play("rumble", -2)
	for t in [0.5, 1.2, 1.75, 2.15]:
		get_tree().create_timer(t).timeout.connect(play.bind("heartbeat", 0))


## 배경음 크기를 seconds 동안 db로 옮긴다.
func duck(db: float, seconds: float) -> void:
	create_tween().tween_property(_ambient, "volume_db", db, seconds)


## config.json의 audio.enabled가 false면 효과음·배경음을 모두 끈다.
func enabled() -> bool:
	return bool(DataDB.config().get("audio", {}).get("enabled", true))


func play(name: String, db: float = 0.0) -> void:
	if not _streams.has(name) or not enabled():
		return
	for p in _players:
		if not p.playing:
			p.stream = _streams[name]
			p.volume_db = db
			p.pitch_scale = randf_range(0.95, 1.05)
			p.play()
			return


func _on_resolved(_actor, _skill_id: String, results: Array) -> void:
	var kinds := {}
	for r in results:
		kinds[r["kind"]] = true
	if kinds.has("dodge"):
		play("whiff", -4)
	if kinds.has("heal") or kinds.has("blessed") or kinds.has("barrier") or kinds.has("haste") or kinds.has("guard") or kinds.has("evade"):
		play("heal", -4)
	if kinds.has("taunt"):
		play("clang_low", -4)
	if not kinds.has("damage"):
		return
	var crit := results.any(func(r): return r.get("crit", false))
	play("perfect" if crit else "hit", -2)


# --- 합성 ---

func _build() -> void:
	_streams["hit"] = _make(0.25, func(t): return _noise() * _env(t, 0.002, 0.12) * 0.7 + sin(TAU * 70.0 * t) * _env(t, 0.002, 0.2))
	_streams["hit_soft"] = _make(0.2, func(t): return _noise() * _env(t, 0.002, 0.07) * 0.4 + sin(TAU * 90.0 * t) * _env(t, 0.002, 0.1) * 0.5)
	_streams["perfect"] = _make(0.5, func(t): return _noise() * _env(t, 0.001, 0.1) * 0.6 + sin(TAU * 60.0 * t) * _env(t, 0.001, 0.25) + sin(TAU * 1320.0 * t) * _env(t, 0.001, 0.35) * 0.35)
	_streams["parry"] = _make(0.9, func(t): return _bell(t, [523.0, 1307.0, 2093.0, 3170.0], 0.5) + _noise() * _env(t, 0.001, 0.03) * 0.5)
	_streams["clang_low"] = _make(0.5, func(t): return _bell(t, [220.0, 587.0, 940.0], 0.25) * 0.8 + _noise() * _env(t, 0.001, 0.05) * 0.3)
	_streams["whiff"] = _make(0.18, func(t): return _noise() * sin(PI * t / 0.18) * 0.25)
	_streams["telegraph"] = _make(0.45, func(t): return sin(TAU * (90.0 + 160.0 * t) * t) * sin(PI * t / 0.45) * 0.5)
	_streams["death"] = _make(0.9, func(t): return sin(TAU * (110.0 - 60.0 * t) * t) * _env(t, 0.01, 0.6) * 0.7 + _noise() * _env(t, 0.01, 0.3) * 0.15)
	_streams["heal"] = _make(0.7, func(t): return (sin(TAU * 660.0 * t) * _env(t, 0.01, 0.3) + sin(TAU * 880.0 * t) * _env(maxf(0.0, t - 0.12), 0.01, 0.3) * float(t > 0.12) + sin(TAU * 1100.0 * t) * _env(maxf(0.0, t - 0.24), 0.01, 0.3) * float(t > 0.24)) * 0.3)
	_streams["tick"] = _make(0.04, func(t): return sin(TAU * 1800.0 * t) * _env(t, 0.001, 0.02) * 0.4)
	_streams["confirm"] = _make(0.15, func(t): return sin(TAU * (700.0 if t < 0.06 else 1050.0) * t) * _env(t, 0.001, 0.12) * 0.35)
	_streams["victory"] = _make(1.4, func(t): return _bell(t, [196.0, 247.0, 294.0, 392.0], 1.0) * 0.6)
	_streams["heartbeat"] = _make(0.5, func(t): return sin(TAU * 48.0 * t) * _env(t, 0.005, 0.07) + sin(TAU * 42.0 * t) * _env(maxf(0.0, t - 0.17), 0.005, 0.09) * float(t > 0.17) * 0.8)
	_streams["rumble"] = _make(2.6, func(t): return (sin(TAU * 31.0 * t) * 0.5 + _noise() * 0.35) * minf(1.0, t / 1.8) * _env(maxf(0.0, t - 2.2), 0.001, 0.2))
	_streams["roar"] = _make(1.5, func(t): return (sin(TAU * (95.0 - 30.0 * t + 6.0 * sin(TAU * 11.0 * t)) * t) * 0.6 + _noise() * 0.5) * _env(t, 0.08, 0.7))
	var amb := _make(4.0, func(t): return sin(TAU * 55.0 * t) * 0.18 + sin(TAU * 82.5 * t) * 0.08 * (0.6 + 0.4 * sin(TAU * 0.5 * t)) + _noise() * 0.05 * (0.5 + 0.5 * sin(TAU * 0.25 * t)))
	amb.loop_mode = AudioStreamWAV.LOOP_FORWARD
	amb.loop_end = int(4.0 * RATE)
	_streams["ambient"] = amb


func _make(seconds: float, fn: Callable) -> AudioStreamWAV:
	var n := int(seconds * RATE)
	var data := PackedByteArray()
	data.resize(n * 2)
	for i in n:
		var v := clampf(float(fn.call(float(i) / RATE)), -1.0, 1.0)
		data.encode_s16(i * 2, int(v * 32000.0))
	var s := AudioStreamWAV.new()
	s.format = AudioStreamWAV.FORMAT_16_BITS
	s.mix_rate = RATE
	s.stereo = false
	s.data = data
	return s


func _noise() -> float:
	return randf() * 2.0 - 1.0


func _env(t: float, attack: float, decay: float) -> float:
	if t < attack:
		return t / attack
	return exp(-(t - attack) / decay)


func _bell(t: float, freqs: Array, decay: float) -> float:
	var v := 0.0
	for i in freqs.size():
		v += sin(TAU * float(freqs[i]) * t) * exp(-t / (decay / (1.0 + i * 0.5))) / (1.0 + i * 0.6)
	return v * _env(t, 0.001, 10.0) * 0.6
