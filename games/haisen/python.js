/* ===== Python engine (Skulpt + gpiozero互換レイヤ) ===== */
var PyEngine = (function(){
  var PY_CORE = [
"import _hw",
"_devs = {}",
"_busy = [False]",
"def _register(pin, dev):",
"    _devs[pin] = dev",
"def _unregister(pin):",
"    if pin in _devs:",
"        del _devs[pin]",
"def dispatch():",
"    if _busy[0]:",
"        return",
"    _busy[0] = True",
"    try:",
"        evs = _hw.events()",
"        for ev in evs:",
"            d = _devs.get(ev[0])",
"            if d is not None:",
"                d._edge(ev[1], ev[2])",
"        now = _hw.now()",
"        for k in list(_devs.keys()):",
"            d = _devs.get(k)",
"            if d is not None:",
"                d._tick(now)",
"    finally:",
"        _busy[0] = False",
"def wait(secs):",
"    if secs is None:",
"        secs = 0",
"    if secs < 0:",
"        raise ValueError('sleep length must be non-negative')",
"    end = _hw.now() + secs",
"    dispatch()",
"    while True:",
"        rem = end - _hw.now()",
"        if rem <= 0:",
"            break",
"        if rem > 0.02:",
"            rem = 0.02",
"        _hw.sleep(rem)",
"        dispatch()",
"    _hw.sleep(0)",
""].join("\n");

  var PY_TIME = [
"from _origtime import *",
"import _core",
"import _hw",
"def sleep(secs):",
"    _core.wait(secs)",
"def time():",
"    return _hw.epoch()",
"def monotonic():",
"    return _hw.now()",
"def perf_counter():",
"    return _hw.now()",
""].join("\n");

  var PY_DHT11 = [
"import _hw",
"import _core",
"",
"class DHT11Result:",
"    ERR_NO_ERROR = 0",
"    ERR_MISSING_DATA = 1",
"    ERR_CRC = 2",
"",
"    error_code = ERR_NO_ERROR",
"    temperature = -1",
"    humidity = -1",
"",
"    def __init__(self, error_code, temperature, humidity):",
"        self.error_code = error_code",
"        self.temperature = temperature",
"        self.humidity = humidity",
"",
"    def is_valid(self):",
"        return self.error_code == DHT11Result.ERR_NO_ERROR",
"",
"class DHT11:",
"    def __init__(self, pin):",
"        self.__pin = pin",
"",
"    def read(self):",
"        _core.wait(0.05)",
"        r = _hw.dht_read(self.__pin)",
"        if r[0] != 0:",
"            return DHT11Result(r[0], 0, 0)",
"        return DHT11Result(0, r[1], r[2])",
""].join("\n");
  var PY_RPI_GPIO = [
"import _hw",
"BCM = 11",
"BOARD = 10",
"IN = 1",
"OUT = 0",
"HIGH = 1",
"LOW = 0",
"PUD_OFF = 20",
"PUD_DOWN = 21",
"PUD_UP = 22",
"RISING = 31",
"FALLING = 32",
"BOTH = 33",
"_mode = [None]",
"_used = []",
"def setwarnings(flag):",
"    pass",
"def setmode(mode):",
"    _mode[0] = mode",
"def getmode():",
"    return _mode[0]",
"def _pin(ch):",
"    if _mode[0] == BOARD:",
"        return _hw.board_to_bcm(ch)",
"    return ch",
"def setup(ch, direction, pull_up_down=PUD_OFF, initial=None):",
"    p = _pin(ch)",
"    if p not in _used:",
"        _used.append(p)",
"    if direction == OUT:",
"        _hw.write(p, 1 if initial else 0)",
"def output(ch, value):",
"    p = _pin(ch)",
"    if p not in _used:",
"        raise RuntimeError(\"The GPIO channel has not been set up as an OUTPUT\")",
"    _hw.write(p, 1 if value else 0)",
"def input(ch):",
"    return _hw.read(_pin(ch))",
"def cleanup(ch=None):",
"    for p in list(_used):",
"        _hw.release(p)",
"    del _used[:]",
""].join("\n");
  var PY_SMBUS = [
"import _hw",
"",
"class SMBus:",
"    def __init__(self, bus=None):",
"        self.bus = bus",
"",
"    def _write(self, addr, data):",
"        if _hw.i2c_write(addr, data) != 0:",
"            raise IOError(121, \"Remote I/O error\")",
"",
"    def _read(self, addr, reg, n):",
"        r = _hw.i2c_read(addr, reg, n)",
"        if r is None:",
"            raise IOError(121, \"Remote I/O error\")",
"        return r",
"",
"    def write_quick(self, addr):",
"        self._write(addr, [])",
"",
"    def write_byte(self, addr, value):",
"        self._write(addr, [value & 0xff])",
"",
"    def write_byte_data(self, addr, reg, value):",
"        self._write(addr, [reg & 0xff, value & 0xff])",
"",
"    def write_word_data(self, addr, reg, value):",
"        self._write(addr, [reg & 0xff, value & 0xff, (value >> 8) & 0xff])",
"",
"    def write_i2c_block_data(self, addr, reg, data):",
"        self._write(addr, [reg & 0xff] + [d & 0xff for d in data])",
"",
"    def read_byte(self, addr):",
"        return self._read(addr, -1, 1)[0]",
"",
"    def read_byte_data(self, addr, reg):",
"        return self._read(addr, reg, 1)[0]",
"",
"    def read_word_data(self, addr, reg):",
"        r = self._read(addr, reg, 2)",
"        return r[0] | (r[1] << 8)",
"",
"    def read_i2c_block_data(self, addr, reg, length=32):",
"        return list(self._read(addr, reg, length))",
"",
"    def close(self):",
"        pass",
"",
"    def __enter__(self):",
"        return self",
"",
"    def __exit__(self, *args):",
"        self.close()",
""].join("\n");
  var PY_SIGNAL = [
"import _core",
"def pause():",
"    while True:",
"        _core.wait(3600)",
""].join("\n");

  var PY_GPIOZERO = [
"import _hw",
"import _core",
"class GPIOZeroError(Exception):",
"    pass",
"class GPIOPinInUse(GPIOZeroError):",
"    pass",
"class BadPinFactory(GPIOZeroError):",
"    pass",
"def _pinnum(pin):",
"    if isinstance(pin, int):",
"        n = pin",
"    elif isinstance(pin, str):",
"        s = pin.strip().upper()",
"        if s.startswith('BOARD'):",
"            n = _hw.board_to_bcm(int(s[5:]))",
"        elif s.startswith('GPIO'):",
"            n = int(s[4:])",
"        elif s.startswith('BCM'):",
"            n = int(s[3:])",
"        else:",
"            n = int(s)",
"    else:",
"        raise GPIOZeroError('ピン番号が正しくありません: ' + str(pin))",
"    if n < 0 or n > 27:",
"        raise GPIOZeroError('GPIO' + str(n) + ' はラズパイにありません（0〜27を指定）')",
"    if n in _core._devs:",
"        raise GPIOPinInUse('GPIO' + str(n) + ' はすでに使われています（close() し忘れ？）')",
"    return n",
"class Device(object):",
"    def __init__(self):",
"        self._closed = False",
"    def close(self):",
"        if not self._closed:",
"            self._closed = True",
"            _core._unregister(self.pin)",
"            _hw.release(self.pin)",
"    @property",
"    def closed(self):",
"        return self._closed",
"    def _check(self):",
"        if self._closed:",
"            raise GPIOZeroError('close() 済みのデバイスは使えません')",
"    def _edge(self, level, t):",
"        pass",
"    def _tick(self, now):",
"        pass",
"    def __enter__(self):",
"        return self",
"    def __exit__(self, a, b, c):",
"        self.close()",
"    def __repr__(self):",
"        return '<gpiozero.' + self.__class__.__name__ + ' object on pin GPIO' + str(self.pin) + '>'",
"class OutputDevice(Device):",
"    def __init__(self, pin=None, active_high=True, initial_value=False, pin_factory=None):",
"        Device.__init__(self)",
"        self.pin = _pinnum(pin)",
"        self.active_high = active_high",
"        self._state = 0",
"        _core._register(self.pin, self)",
"        _hw.setup_out(self.pin)",
"        self._write(1 if initial_value else 0)",
"    def _write(self, v):",
"        self._state = v",
"        lv = v if self.active_high else 1 - v",
"        _hw.write(self.pin, lv)",
"    def on(self):",
"        self._check()",
"        _hw.stop_blink(self.pin)",
"        self._write(1)",
"    def off(self):",
"        self._check()",
"        _hw.stop_blink(self.pin)",
"        self._write(0)",
"    def toggle(self):",
"        if self.is_active:",
"            self.off()",
"        else:",
"            self.on()",
"    @property",
"    def value(self):",
"        lv = _hw.out_level(self.pin)",
"        return lv if self.active_high else 1 - lv",
"    @value.setter",
"    def value(self, v):",
"        self._check()",
"        _hw.stop_blink(self.pin)",
"        self._write(v)",
"    @property",
"    def is_active(self):",
"        return bool(self.value)",
"    def close(self):",
"        if not self._closed:",
"            _hw.stop_blink(self.pin)",
"        Device.close(self)",
"class DigitalOutputDevice(OutputDevice):",
"    def _write(self, v):",
"        OutputDevice._write(self, 1 if v else 0)",
"    def blink(self, on_time=1, off_time=1, n=None, background=True):",
"        self._check()",
"        _hw.blink(self.pin, on_time, off_time, -1 if n is None else n, self.active_high, 0, 0)",
"        if not background:",
"            if n is None:",
"                _core.wait(10 ** 9)",
"            _core.wait((on_time + off_time) * n)",
"class LED(DigitalOutputDevice):",
"    @property",
"    def is_lit(self):",
"        return self.is_active",
"class Buzzer(DigitalOutputDevice):",
"    def beep(self, on_time=1, off_time=1, n=None, background=True):",
"        self.blink(on_time, off_time, n, background)",
"class PWMOutputDevice(OutputDevice):",
"    def __init__(self, pin=None, active_high=True, initial_value=0, frequency=100, pin_factory=None):",
"        self.frequency = frequency",
"        OutputDevice.__init__(self, pin, active_high, initial_value)",
"    def _write(self, v):",
"        v = float(v)",
"        if v < 0 or v > 1:",
"            raise ValueError('PWMの値は0〜1の範囲で指定してね')",
"        OutputDevice._write(self, v)",
"    def blink(self, on_time=1, off_time=1, fade_in_time=0, fade_out_time=0, n=None, background=True):",
"        self._check()",
"        _hw.blink(self.pin, on_time, off_time, -1 if n is None else n, self.active_high, fade_in_time, fade_out_time)",
"        if not background:",
"            if n is None:",
"                _core.wait(10 ** 9)",
"            _core.wait((on_time + off_time + fade_in_time + fade_out_time) * n)",
"    def pulse(self, fade_in_time=1, fade_out_time=1, n=None, background=True):",
"        self.blink(0, 0, fade_in_time, fade_out_time, n, background)",
"class PWMLED(PWMOutputDevice):",
"    @property",
"    def is_lit(self):",
"        return self.value > 0",
"class InputDevice(Device):",
"    def __init__(self, pin=None, pull_up=False, active_state=None, pin_factory=None):",
"        Device.__init__(self)",
"        self.pin = _pinnum(pin)",
"        if pull_up is None:",
"            if active_state is None:",
"                raise GPIOZeroError('pull_up=None のときは active_state を指定してね')",
"            self._active_high = bool(active_state)",
"            pull = 'none'",
"        else:",
"            if active_state is not None:",
"                raise GPIOZeroError('pull_up を指定したときは active_state は指定できません')",
"            self._active_high = not pull_up",
"            pull = 'up' if pull_up else 'down'",
"        self.pull_up = pull_up",
"        _core._register(self.pin, self)",
"        _hw.setup_in(self.pin, pull)",
"    @property",
"    def value(self):",
"        self._check()",
"        raw = _hw.read(self.pin)",
"        return raw if self._active_high else 1 - raw",
"    @property",
"    def is_active(self):",
"        return bool(self.value)",
"class DigitalInputDevice(InputDevice):",
"    def __init__(self, pin=None, pull_up=False, active_state=None, bounce_time=None, pin_factory=None):",
"        InputDevice.__init__(self, pin, pull_up, active_state)",
"        self.bounce_time = bounce_time",
"        self._last_edge_t = -1000.0",
"        self._last_active = self.is_active",
"        self._act_t = None",
"        self._held = False",
"        self._held_t = 0",
"        self.when_activated = None",
"        self.when_deactivated = None",
"        self.hold_time = 1",
"        self.hold_repeat = False",
"        self.when_held = None",
"    def _edge(self, level, t):",
"        if self._closed:",
"            return",
"        if self.bounce_time is not None and (t - self._last_edge_t) < self.bounce_time:",
"            return",
"        active = (level == 1) if self._active_high else (level == 0)",
"        if active == self._last_active:",
"            return",
"        self._last_edge_t = t",
"        self._last_active = active",
"        if active:",
"            self._act_t = t",
"            self._held = False",
"            cb = self.when_activated",
"        else:",
"            self._act_t = None",
"            self._held = False",
"            cb = self.when_deactivated",
"        if cb is not None:",
"            cb()",
"    def _tick(self, now):",
"        if self._closed or self._act_t is None or self.when_held is None:",
"            return",
"        if not self._held and now - self._act_t >= self.hold_time:",
"            self._held = True",
"            self._held_t = now",
"            self.when_held()",
"        elif self._held and self.hold_repeat and now - self._held_t >= self.hold_time:",
"            self._held_t = now",
"            self.when_held()",
"    @property",
"    def active_time(self):",
"        if self._act_t is None:",
"            return None",
"        return _hw.now() - self._act_t",
"    @property",
"    def is_held(self):",
"        return self._held",
"    def wait_for_active(self, timeout=None):",
"        t0 = _hw.now()",
"        while not self.is_active:",
"            if timeout is not None and _hw.now() - t0 >= timeout:",
"                return False",
"            _core.wait(0.01)",
"        return True",
"    def wait_for_inactive(self, timeout=None):",
"        t0 = _hw.now()",
"        while self.is_active:",
"            if timeout is not None and _hw.now() - t0 >= timeout:",
"                return False",
"            _core.wait(0.01)",
"        return True",
"class Button(DigitalInputDevice):",
"    def __init__(self, pin=None, pull_up=True, active_state=None, bounce_time=None, hold_time=1, hold_repeat=False, pin_factory=None):",
"        DigitalInputDevice.__init__(self, pin, pull_up, active_state, bounce_time)",
"        self.hold_time = hold_time",
"        self.hold_repeat = hold_repeat",
"    @property",
"    def is_pressed(self):",
"        return self.is_active",
"    @property",
"    def pressed_time(self):",
"        return self.active_time",
"    @property",
"    def when_pressed(self):",
"        return self.when_activated",
"    @when_pressed.setter",
"    def when_pressed(self, f):",
"        self.when_activated = f",
"    @property",
"    def when_released(self):",
"        return self.when_deactivated",
"    @when_released.setter",
"    def when_released(self, f):",
"        self.when_deactivated = f",
"    def wait_for_press(self, timeout=None):",
"        return self.wait_for_active(timeout)",
"    def wait_for_release(self, timeout=None):",
"        return self.wait_for_inactive(timeout)",
"class LineSensor(DigitalInputDevice):",
"    pass",
"class MotionSensor(DigitalInputDevice):",
"    pass",
"class LEDBoard(object):",
"    def __init__(self, *pins, **kw):",
"        pwm = kw.get('pwm', False)",
"        ah = kw.get('active_high', True)",
"        iv = kw.get('initial_value', False)",
"        cls = PWMLED if pwm else LED",
"        self.leds = tuple([cls(p, active_high=ah, initial_value=iv) for p in pins])",
"    def __getitem__(self, i):",
"        return self.leds[i]",
"    def __len__(self):",
"        return len(self.leds)",
"    def __iter__(self):",
"        return iter(self.leds)",
"    def on(self, *idx):",
"        for i, l in enumerate(self.leds):",
"            if not idx or i in idx:",
"                l.on()",
"    def off(self, *idx):",
"        for i, l in enumerate(self.leds):",
"            if not idx or i in idx:",
"                l.off()",
"    def toggle(self, *idx):",
"        for i, l in enumerate(self.leds):",
"            if not idx or i in idx:",
"                l.toggle()",
"    @property",
"    def value(self):",
"        return tuple([l.value for l in self.leds])",
"    @value.setter",
"    def value(self, vals):",
"        for l, v in zip(self.leds, vals):",
"            l.value = v",
"    @property",
"    def is_active(self):",
"        return any([l.is_active for l in self.leds])",
"    def close(self):",
"        for l in self.leds:",
"            l.close()",
"    def __enter__(self):",
"        return self",
"    def __exit__(self, a, b, c):",
"        self.close()",
"LEDBarGraph = LEDBoard",
"class Motor(object):",
"    def __init__(self, forward=None, backward=None, enable=None, pwm=True, pin_factory=None):",
"        cls = PWMOutputDevice if pwm else DigitalOutputDevice",
"        self.forward_device = cls(forward)",
"        self.backward_device = cls(backward)",
"    def forward(self, speed=1):",
"        self.backward_device.off()",
"        self.forward_device.value = speed",
"    def backward(self, speed=1):",
"        self.forward_device.off()",
"        self.backward_device.value = speed",
"    def stop(self):",
"        self.forward_device.off()",
"        self.backward_device.off()",
"    def close(self):",
"        self.forward_device.close()",
"        self.backward_device.close()",
"class MCP3208(object):",
"    def __init__(self, channel=0, differential=False, max_voltage=3.3, **spi_args):",
"        if channel < 0 or channel > 7:",
"            raise GPIOZeroError('MCP3208のチャンネルは0〜7で指定してね')",
"        self.channel = channel",
"        self.differential = differential",
"        self.max_voltage = max_voltage",
"        self.bits = 12",
"        self._device = spi_args.get('device', 0)",
"        self._closed = False",
"    def _check(self):",
"        if self._closed:",
"            raise GPIOZeroError('close() 済みのMCP3208は使えません')",
"    @property",
"    def raw_value(self):",
"        self._check()",
"        return _hw.adc_read(self.channel, self._device)",
"    @property",
"    def value(self):",
"        return self.raw_value / 4095.0",
"    @property",
"    def voltage(self):",
"        return self.value * self.max_voltage",
"    @property",
"    def closed(self):",
"        return self._closed",
"    def close(self):",
"        self._closed = True",
"    def __enter__(self):",
"        return self",
"    def __exit__(self, a, b, c):",
"        self.close()",
"    def __repr__(self):",
"        return '<gpiozero.MCP3208 object on channel ' + str(self.channel) + '>'",
"class Servo(Device):",
"    def __init__(self, pin=None, initial_value=0, min_pulse_width=1/1000, max_pulse_width=2/1000, frame_width=20/1000, pin_factory=None):",
"        Device.__init__(self)",
"        self.pin = _pinnum(pin)",
"        _core._register(self.pin, self)",
"        _hw.setup_out(self.pin)",
"        self._v = None",
"        self.value = initial_value",
"    @property",
"    def value(self):",
"        return self._v",
"    @value.setter",
"    def value(self, v):",
"        self._check()",
"        if v is not None:",
"            v = float(v)",
"            if v < -1 or v > 1:",
"                raise ValueError('Servoのvalueは-1〜1の範囲で指定してね')",
"        self._v = v",
"        _hw.servo(self.pin, -9 if v is None else v)",
"    def min(self):",
"        self.value = -1",
"    def mid(self):",
"        self.value = 0",
"    def max(self):",
"        self.value = 1",
"    def detach(self):",
"        self.value = None",
"class AngularServo(Servo):",
"    def __init__(self, pin=None, initial_angle=0, min_angle=-90, max_angle=90, min_pulse_width=1/1000, max_pulse_width=2/1000, frame_width=20/1000, pin_factory=None):",
"        self.min_angle = min_angle",
"        self.max_angle = max_angle",
"        Servo.__init__(self, pin, None)",
"        self.angle = initial_angle",
"    @property",
"    def angle(self):",
"        if self._v is None:",
"            return None",
"        return self.min_angle + (self._v + 1) / 2.0 * (self.max_angle - self.min_angle)",
"    @angle.setter",
"    def angle(self, a):",
"        if a is None:",
"            self.value = None",
"            return",
"        lo = min(self.min_angle, self.max_angle)",
"        hi = max(self.min_angle, self.max_angle)",
"        if a < lo or a > hi:",
"            raise ValueError('角度は' + str(lo) + '〜' + str(hi) + 'の範囲で指定してね')",
"        self.value = (a - self.min_angle) / float(self.max_angle - self.min_angle) * 2 - 1",
""].join("\n");

  var PY_MPL_INIT = "__version__ = '3.6.3'\nrcParams = {'font.family': 'sans-serif', 'font.size': 10.0}\ndef use(*args, **kwargs):\n    pass\n";
  var PY_MPL_PYPLOT = "import matplotlib\nimport _hw\nimport _core\nrcParams = matplotlib.rcParams\n_COLORS = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf']\n_CL = {'b': '#1f77b4', 'g': '#2ca02c', 'r': '#d62728', 'c': '#17becf', 'm': '#e377c2', 'y': '#bcbd22', 'k': '#000000', 'w': '#ffffff'}\n_NAMED = {'blue': '#1f77b4', 'orange': '#ff7f0e', 'green': '#2ca02c', 'red': '#d62728', 'purple': '#9467bd', 'brown': '#8c564b', 'pink': '#e377c2', 'gray': '#7f7f7f', 'grey': '#7f7f7f', 'olive': '#bcbd22', 'cyan': '#17becf', 'black': '#000000', 'white': '#ffffff', 'yellow': '#e6c300', 'magenta': '#e377c2'}\n_figs = []\n_cur = [None]\n\ndef _num(v):\n    try:\n        return float(v)\n    except Exception:\n        return None\n\ndef _tolist(v):\n    if v is None:\n        return []\n    if isinstance(v, (int, float)):\n        return [float(v)]\n    return [_num(x) for x in v]\n\ndef _color(c):\n    if c is None:\n        return None\n    c = str(c)\n    if c in _CL:\n        return _CL[c]\n    if c.lower() in _NAMED:\n        return _NAMED[c.lower()]\n    if c.startswith('C') and c[1:].isdigit():\n        return _COLORS[int(c[1:]) % 10]\n    return c\n\ndef _parse_fmt(fmt):\n    color = None\n    ls = None\n    marker = None\n    s = fmt\n    for st in ['--', '-.', '-', ':']:\n        if st in s:\n            ls = st\n            s = s.replace(st, '', 1)\n            break\n    for ch in s:\n        if ch in _CL:\n            color = _CL[ch]\n        elif ch in 'o.xs^v*+d':\n            marker = ch\n    if ls is None and marker is not None:\n        ls = 'None'\n    return color, ls, marker\n\nclass Line2D(object):\n    def __init__(self, ax, x, y, color, label, lw, ls, marker, kind='line'):\n        self.axes = ax\n        self._x = x\n        self._y = y\n        self._color = color\n        self._label = label\n        self._lw = lw\n        self._ls = ls\n        self._marker = marker\n        self._kind = kind\n    def set_ydata(self, y):\n        self._y = _tolist(y)\n    def set_xdata(self, x):\n        self._x = _tolist(x)\n    def set_data(self, x, y=None):\n        if y is None:\n            x, y = x\n        self._x = _tolist(x)\n        self._y = _tolist(y)\n    def get_ydata(self):\n        return list(self._y)\n    def get_xdata(self):\n        return list(self._x)\n    def set_color(self, c):\n        self._color = _color(c)\n    def set_label(self, s):\n        self._label = s\n    def get_label(self):\n        return self._label\n    def set_linewidth(self, w):\n        self._lw = w\n    def set_linestyle(self, s):\n        self._ls = s\n    def set_visible(self, b):\n        self._visible = b\n    def remove(self):\n        if self in self.axes.lines:\n            self.axes.lines.remove(self)\n    def _data(self):\n        return {'x': self._x, 'y': self._y, 'color': self._color, 'label': self._label, 'lw': self._lw, 'ls': self._ls, 'marker': self._marker, 'kind': self._kind, 'visible': getattr(self, '_visible', True)}\n\nclass Axes(object):\n    def __init__(self, fig, rows=1, cols=1, idx=1):\n        self.figure = fig\n        self._pos = (rows, cols, idx)\n        self.cla()\n    def cla(self):\n        self.lines = []\n        self._xlim = None\n        self._ylim = None\n        self._xlabel = ''\n        self._ylabel = ''\n        self._title = ''\n        self._legend = None\n        self._grid = False\n        self._ci = 0\n    clear = cla\n    def _next_color(self):\n        c = _COLORS[self._ci % 10]\n        self._ci += 1\n        return c\n    def plot(self, *args, **kw):\n        args = list(args)\n        out = []\n        while args:\n            if len(args) >= 2 and not isinstance(args[1], str):\n                x = _tolist(args.pop(0))\n                y = _tolist(args.pop(0))\n            else:\n                y = _tolist(args.pop(0))\n                x = [float(i) for i in range(len(y))]\n            fmt = ''\n            if args and isinstance(args[0], str):\n                fmt = args.pop(0)\n            c, ls, mk = _parse_fmt(fmt)\n            color = _color(kw.get('color', kw.get('c', None))) or c or self._next_color()\n            lw = kw.get('linewidth', kw.get('lw', 1.5))\n            ls = kw.get('linestyle', kw.get('ls', ls or '-'))\n            mk = kw.get('marker', mk)\n            ln = Line2D(self, x, y, color, kw.get('label', None), lw, ls, mk)\n            self.lines.append(ln)\n            out.append(ln)\n        return out\n    def scatter(self, x, y, **kw):\n        color = _color(kw.get('color', kw.get('c', None))) or self._next_color()\n        ln = Line2D(self, _tolist(x), _tolist(y), color, kw.get('label', None), 0, 'None', 'o')\n        self.lines.append(ln)\n        return ln\n    def axhline(self, y=0, **kw):\n        color = _color(kw.get('color', kw.get('c', None))) or self._next_color()\n        ln = Line2D(self, [], [float(y)], color, kw.get('label', None), kw.get('linewidth', kw.get('lw', 1.0)), kw.get('linestyle', kw.get('ls', '-')), None, 'hline')\n        self.lines.append(ln)\n        return ln\n    def axvline(self, x=0, **kw):\n        color = _color(kw.get('color', kw.get('c', None))) or self._next_color()\n        ln = Line2D(self, [float(x)], [], color, kw.get('label', None), kw.get('linewidth', kw.get('lw', 1.0)), kw.get('linestyle', kw.get('ls', '-')), None, 'vline')\n        self.lines.append(ln)\n        return ln\n    def _lim(self, a, b):\n        if isinstance(a, (list, tuple)):\n            a, b = a[0], a[1]\n        return [a, b]\n    def set_ylim(self, bottom=None, top=None, **kw):\n        bottom = kw.get('ymin', bottom)\n        top = kw.get('ymax', top)\n        self._ylim = self._lim(bottom, top)\n    def set_xlim(self, left=None, right=None, **kw):\n        left = kw.get('xmin', left)\n        right = kw.get('xmax', right)\n        self._xlim = self._lim(left, right)\n    def get_ylim(self):\n        return tuple(self._ylim) if self._ylim else (0.0, 1.0)\n    def get_xlim(self):\n        return tuple(self._xlim) if self._xlim else (0.0, 1.0)\n    def set_xlabel(self, s, **kw):\n        self._xlabel = str(s)\n    def set_ylabel(self, s, **kw):\n        self._ylabel = str(s)\n    def set_title(self, s, **kw):\n        self._title = str(s)\n    def legend(self, *args, **kw):\n        self._legend = kw.get('loc', 'upper right')\n    def grid(self, visible=True, *args, **kw):\n        self._grid = bool(visible) if visible is not None else True\n    def set_xticks(self, *a, **k):\n        pass\n    def set_yticks(self, *a, **k):\n        pass\n    def tick_params(self, *a, **k):\n        pass\n    def margins(self, *a, **k):\n        pass\n    def relim(self):\n        pass\n    def autoscale_view(self, *a, **k):\n        pass\n    def _data(self):\n        return {'pos': list(self._pos), 'lines': [l._data() for l in self.lines], 'xlim': self._xlim, 'ylim': self._ylim, 'xlabel': self._xlabel, 'ylabel': self._ylabel, 'title': self._title, 'legend': self._legend, 'grid': self._grid}\n\nclass Figure(object):\n    def __init__(self, num):\n        self.number = num\n        self.axes = []\n        self._anims = []\n        self._sup = ''\n        self._closed = False\n    def add_subplot(self, *args, **kw):\n        rows, cols, idx = 1, 1, 1\n        if len(args) == 1 and isinstance(args[0], int) and args[0] >= 100:\n            n = args[0]\n            rows, cols, idx = n // 100, (n // 10) % 10, n % 10\n        elif len(args) >= 3:\n            rows, cols, idx = args[0], args[1], args[2]\n        for a in self.axes:\n            if a._pos == (rows, cols, idx):\n                return a\n        ax = Axes(self, rows, cols, idx)\n        self.axes.append(ax)\n        return ax\n    def gca(self):\n        if not self.axes:\n            return self.add_subplot()\n        return self.axes[-1]\n    def suptitle(self, s, **kw):\n        self._sup = str(s)\n    def tight_layout(self, *a, **k):\n        pass\n    def savefig(self, *a, **k):\n        print('（このシミュレータではグラフをファイルに保存できないよ）')\n    def _data(self):\n        return {'num': self.number, 'suptitle': self._sup, 'axes': [a._data() for a in self.axes]}\n    def _draw(self):\n        if not self._closed:\n            _hw.plot_draw(self._data())\n\ndef figure(num=None, figsize=None, **kw):\n    if isinstance(num, int):\n        for f in _figs:\n            if f.number == num:\n                _cur[0] = f\n                return f\n    f = Figure(len(_figs) + 1)\n    _figs.append(f)\n    _cur[0] = f\n    return f\n\ndef gcf():\n    if _cur[0] is None:\n        return figure()\n    return _cur[0]\n\ndef gca():\n    return gcf().gca()\n\ndef subplot(*args, **kw):\n    return gcf().add_subplot(*args, **kw)\n\ndef subplots(nrows=1, ncols=1, **kw):\n    f = figure()\n    if nrows == 1 and ncols == 1:\n        return f, f.add_subplot(1, 1, 1)\n    axs = []\n    for r in range(nrows):\n        row = []\n        for c in range(ncols):\n            row.append(f.add_subplot(nrows, ncols, r * ncols + c + 1))\n        axs.append(row)\n    if nrows == 1:\n        return f, axs[0]\n    if ncols == 1:\n        return f, [r[0] for r in axs]\n    return f, axs\n\ndef plot(*args, **kw):\n    return gca().plot(*args, **kw)\ndef scatter(*args, **kw):\n    return gca().scatter(*args, **kw)\ndef axhline(*args, **kw):\n    return gca().axhline(*args, **kw)\ndef axvline(*args, **kw):\n    return gca().axvline(*args, **kw)\ndef xlabel(s, **kw):\n    gca().set_xlabel(s)\ndef ylabel(s, **kw):\n    gca().set_ylabel(s)\ndef title(s, **kw):\n    gca().set_title(s)\ndef xlim(*args, **kw):\n    if args or kw:\n        gca().set_xlim(*args, **kw)\n    return gca().get_xlim()\ndef ylim(*args, **kw):\n    if args or kw:\n        gca().set_ylim(*args, **kw)\n    return gca().get_ylim()\ndef legend(*args, **kw):\n    gca().legend(*args, **kw)\ndef grid(*args, **kw):\n    gca().grid(*args, **kw)\ndef cla():\n    gca().cla()\ndef clf():\n    gcf().axes = []\ndef suptitle(s, **kw):\n    gcf().suptitle(s)\ndef tight_layout(*a, **k):\n    pass\ndef subplots_adjust(*a, **k):\n    pass\ndef savefig(*a, **k):\n    gcf().savefig()\ndef ion():\n    pass\ndef ioff():\n    pass\ndef draw():\n    gcf()._draw()\ndef close(fig=None):\n    f = gcf() if fig is None or fig == 'all' else fig\n    f._closed = True\n    _hw.plot_close()\n\ndef pause(interval):\n    f = gcf()\n    _hw.plot_open(f.number)\n    f._draw()\n    _core.wait(interval)\n\ndef show(block=None):\n    figs = [f for f in _figs if not f._closed]\n    if not figs:\n        return\n    f = figs[-1]\n    _hw.plot_open(f.number)\n    f._draw()\n    anims = []\n    for g in figs:\n        anims = anims + g._anims\n    while not _hw.plot_closed():\n        now = _hw.now()\n        for a in anims:\n            if now >= a._next:\n                a._next = now + a.interval / 1000.0\n                a._step()\n        _core.wait(0.01)\n    for g in figs:\n        g._closed = True\n";
  var PY_MPL_ANIM = "class FuncAnimation(object):\n    def __init__(self, fig, func, frames=None, init_func=None, fargs=None, interval=200, repeat=True, blit=False, **kwargs):\n        self._fig = fig\n        self._func = func\n        self._fargs = tuple(fargs) if fargs is not None else ()\n        self.interval = interval\n        self._repeat = repeat\n        if frames is None:\n            self._frames = None\n        elif isinstance(frames, int):\n            self._frames = list(range(frames))\n        elif callable(frames):\n            self._frames = None\n            self._gen = frames\n        else:\n            self._frames = list(frames)\n        self._i = 0\n        self._next = 0.0\n        self._done = False\n        fig._anims.append(self)\n        if init_func is not None:\n            init_func()\n    def _step(self):\n        if self._done:\n            return\n        if self._frames is None:\n            frame = self._i\n        else:\n            if len(self._frames) == 0:\n                self._done = True\n                return\n            if self._i >= len(self._frames):\n                if not self._repeat:\n                    self._done = True\n                    return\n                self._i = 0\n            frame = self._frames[self._i]\n        self._i += 1\n        self._func(frame, *self._fargs)\n        self._fig._draw()\n    def save(self, *args, **kwargs):\n        print('（このシミュレータではアニメーションの保存はできないよ）')\n    def pause(self):\n        self._done = True\n    def resume(self):\n        self._done = False\nclass ArtistAnimation(object):\n    def __init__(self, *args, **kwargs):\n        raise NotImplementedError('ArtistAnimationはこのシミュレータでは使えないよ。FuncAnimationを使ってね')\n";

  var PY_KI = "class KeyboardInterrupt(BaseException):\n    pass\n";

  var HW_JS = "var $builtinmodule = function(name){ return PyEngine._hwModule(); };";

  var state = { hw:null, running:false, stopReq:false, killReq:false, events:[], t0:0, blinkTimers:{}, outLevel:{}, onOutput:null, runId:0 };

  function now(){ return (performance.now() - state.t0)/1000; }
  function interrupt(){
    var KI = Sk.builtins["KeyboardInterrupt"];
    return Sk.misceval.callsimArray(KI, []);
  }
  function checkStop(){ if (state.stopReq) { state.stopReq = false; throw interrupt(); } }
  function js(v){ return Sk.ffi.remapToJs(v); }
  var NONE = function(){ return Sk.builtin.none.none$; };

  function stopBlink(pin){ var t = state.blinkTimers[pin]; if (t){ clearInterval(t.iv); delete state.blinkTimers[pin]; } }
  function setOut(pin, v){ state.outLevel[pin] = v; state.hw.write(pin, v); }

  function hwModule(){
    var m = {};
    function f(fn){ return new Sk.builtin.func(fn); }
    m.events = f(function(){
      var evs = state.events.splice(0);
      return Sk.ffi.remapToPy(evs.map(function(e){ return [e.pin, e.level, e.t]; }));
    });
    m.now = f(function(){ return new Sk.builtin.float_(now()); });
    m.epoch = f(function(){ return new Sk.builtin.float_(Date.now()/1000); });
    m.sleep = f(function(sec){
      checkStop();
      var ms = Math.max(0, js(sec)*1000);
      var id = state.runId;
      return Sk.misceval.promiseToSuspension(new Promise(function(res){ setTimeout(res, ms); }).then(function(){
        if (id !== state.runId || state.killReq) throw new Sk.builtin.SystemExit("stopped");
        checkStop();
        return Sk.builtin.none.none$;
      }));
    });
    m.setup_out = f(function(p){ checkStop(); state.hw.setupOut(js(p)); return NONE(); });
    m.setup_in = f(function(p, pull){ checkStop(); state.hw.setupIn(js(p), js(pull)); return NONE(); });
    m.write = f(function(p, v){ checkStop(); setOut(js(p), js(v)); return NONE(); });
    m.out_level = f(function(p){ var v = state.outLevel[js(p)] || 0; return (v === 0 || v === 1) ? new Sk.builtin.int_(v) : new Sk.builtin.float_(v); });
    m.read = f(function(p){ checkStop(); return new Sk.builtin.int_(state.hw.read(js(p)) ? 1 : 0); });
    m.release = f(function(p){ var pin = js(p); stopBlink(pin); delete state.outLevel[pin]; state.hw.release(pin); return NONE(); });
    m.board_to_bcm = f(function(b){ var r = state.hw.boardToBcm(js(b)); if (r == null) throw new Sk.builtin.ValueError("BOARD" + js(b) + " はGPIOピンではありません"); return new Sk.builtin.int_(r); });
    m.servo = f(function(p, v){ checkStop(); var val = js(v); state.hw.servo(js(p), val < -2 ? null : val); return NONE(); });
    m.adc_read = f(function(ch, dev){ checkStop(); var r = state.hw.adc ? state.hw.adc(js(ch), js(dev)) : 0; return new Sk.builtin.int_(r | 0); });
    m.i2c_write = f(function(a, d){ checkStop(); var arr = js(d) || []; return new Sk.builtin.int_(state.hw.i2cWrite ? state.hw.i2cWrite(js(a) | 0, arr.map(function(x){ return x | 0; })) : -1); });
    m.i2c_read = f(function(a, r, n){ checkStop(); var res = state.hw.i2cRead ? state.hw.i2cRead(js(a) | 0, js(r) | 0, js(n) | 0) : null; if (!res) return Sk.builtin.none.none$; return new Sk.builtin.list(res.map(function(x){ return new Sk.builtin.int_(x | 0); })); });
    m.dht_read = f(function(p){ checkStop(); var r = state.hw.dht ? state.hw.dht(js(p)) : [1, 0, 0]; return new Sk.builtin.list([new Sk.builtin.int_(r[0] | 0), new Sk.builtin.float_(+r[1]), new Sk.builtin.float_(+r[2])]); });
    m.plot_draw = f(function(d){ if (state.hw.plot) state.hw.plot(Sk.ffi.remapToJs(d)); return NONE(); });
    m.plot_open = f(function(n){ if (state.hw.plotOpen) state.hw.plotOpen(js(n)); return NONE(); });
    m.plot_close = f(function(){ if (state.hw.plotClose) state.hw.plotClose(); return NONE(); });
    m.plot_closed = f(function(){ checkStop(); return (state.hw.plotClosed && state.hw.plotClosed()) ? Sk.builtin.bool.true$ : Sk.builtin.bool.false$; });
    m.stop_blink = f(function(p){ stopBlink(js(p)); return NONE(); });
    m.blink = f(function(p, on, off, n, ah, fin, fout){
      var pin = js(p), onT = js(on), offT = js(off), cnt = js(n), hi = js(ah), fi = js(fin), fo = js(fout);
      stopBlink(pin);
      var period = onT + offT + fi + fo; if (period <= 0) return NONE();
      var start = performance.now();
      function lvl(){
        var el = (performance.now() - start)/1000;
        if (cnt >= 0 && el >= period*cnt){ stopBlink(pin); setOut(pin, hi ? 0 : 1); return; }
        var ph = el % period, v;
        if (ph < fi) v = ph/fi; else if (ph < fi+onT) v = 1; else if (ph < fi+onT+fo) v = 1 - (ph-fi-onT)/fo; else v = 0;
        if (!fi && !fo) v = v >= 0.5 ? 1 : 0;
        setOut(pin, hi ? v : 1 - v);
      }
      state.blinkTimers[pin] = { iv: setInterval(lvl, (fi || fo) ? 30 : 10) };
      lvl();
      return NONE();
    });
    return m;
  }

  var JP_HINTS = [
    [/IndentationError/, "インデント（字下げ）がずれてるよ。ブロックの中はスペース4つで揃えてね。"],
    [/NameError: name '(.+?)' is not defined/, "「$1」が定義されてないよ。スペルミスか import 忘れかも。"],
    [/SyntaxError/, "書き方（文法）が間違ってるよ。コロン「:」やカッコの閉じ忘れをチェックしてね。"],
    [/ImportError|ModuleNotFoundError/, "そのモジュールはこのシミュレータでは使えないよ（gpiozero・time・signal・random・math などはOK）。"],
    [/AttributeError: '(.+?)' object has no attribute '(.+?)'/, "$1 には「$2」がないよ。名前を確認してね。"],
    [/TypeError/, "型や引数の数が合ってないよ。"],
    [/GPIOPinInUse/, "同じGPIOを2回使おうとしてるよ。"],
    [/UnboundLocalError/, "関数の中で外の変数を書き換えるときは global 宣言が必要だよ。"]
  ];
  function hint(msg){ for (var i=0;i<JP_HINTS.length;i++){ var m = msg.match(JP_HINTS[i][0]); if (m) return (JP_HINTS[i][1].replace(/\$(\d)/g, function(_, k){ return m[+k] || ""; })); } return ""; }

  function run(code, opts){
    if (state.running) return Promise.reject(new Error("already running"));
    state.hw = opts.hw; state.onOutput = opts.onOutput || function(){};
    state.running = true; state.stopReq = false; state.killReq = false; state.events = []; state.outLevel = {};
    state.t0 = performance.now(); state.runId++;
    var origTime = Sk.builtinFiles["files"]["src/lib/time.js"];
    Sk.configure({
      sysargv: ["main.py"],
      output: function(t){ state.onOutput(t, "out"); },
      read: function(x){
        if (x === "src/lib/_hw.js") return HW_JS;
        if (x === "src/lib/_core.py") return PY_CORE;
        if (x === "src/lib/time.py") return PY_TIME;
        if (x === "src/lib/time.js") throw "File not found: '" + x + "'";
        if (x === "src/lib/_origtime.js") return origTime;
        if (x === "src/lib/signal.py") return PY_SIGNAL;
        if (x === "src/lib/signal.js") throw "File not found: '" + x + "'";
        if (x === "src/lib/gpiozero.py" || x === "src/lib/gpiozero/__init__.py") return PY_GPIOZERO;
        if (x === "src/lib/_ki.py") return PY_KI;
        if (x === "src/lib/matplotlib/__init__.py") return PY_MPL_INIT;
        if (x === "src/lib/matplotlib/pyplot.py") return PY_MPL_PYPLOT;
        if (x === "src/lib/matplotlib/animation.py") return PY_MPL_ANIM;
        if (x === "src/lib/dht11.py" || x === "src/lib/dht11/__init__.py") return PY_DHT11;
        if (x === "src/lib/RPi/__init__.py") return "#\n";
        if (x === "src/lib/RPi/GPIO.py") return PY_RPI_GPIO;
        if (x === "src/lib/smbus.py" || x === "src/lib/smbus2.py") return PY_SMBUS;
        if (/^src\/lib\/matplotlib\//.test(x)) throw "File not found: '" + x + "'";
        if (Sk.builtinFiles === undefined || Sk.builtinFiles["files"][x] === undefined) throw "File not found: '" + x + "'";
        return Sk.builtinFiles["files"][x];
      },
      __future__: Sk.python3,
      yieldLimit: 50,
      execLimit: null,
      killableWhile: true,
      killableFor: true
    });
    // 全角￥→バックスラッシュ、全角スペース→半角
    code = code.replace(/¥/g, "\\").replace(/　/g, "  ").replace(/\r\n?/g, "\n");
    var id = state.runId;
    var handlers = { "*": function(r){
      if (state.killReq || id !== state.runId) throw new Sk.builtin.SystemExit("stopped");
      if (r.data && (r.data.type === "Sk.yield" || r.data.type === "Sk.delay")) {
        return new Promise(function(res, rej){ setTimeout(function(){ try { if (state.killReq || id !== state.runId) throw new Sk.builtin.SystemExit("stopped"); res(r.resume()); } catch(e){ rej(e); } }, 0); });
      }
      return null;
    } };
    var p = Sk.misceval.asyncToPromise(function(){
      return Sk.importMainWithBody("_ki", false, PY_KI, true);
    }, handlers).then(function(mod){
      Sk.builtins["KeyboardInterrupt"] = mod.$d["KeyboardInterrupt"];
      return Sk.misceval.asyncToPromise(function(){
        return Sk.importMainWithBody("<stdin>", false, code, true);
      }, handlers);
    });
    return p.then(function(){ return finish(null); }, function(err){ return finish(err); });
  }
  function finish(err){
    Object.keys(state.blinkTimers).forEach(function(k){ stopBlink(+k); });
    state.running = false;
    var res = { ok: true, msg: "", hint: "" };
    if (err){
      var s;
      if (err instanceof Sk.builtin.SystemExit) { res.stopped = true; s = ""; }
      else if (err.tp$name === "KeyboardInterrupt") { res.stopped = true; s = "KeyboardInterrupt"; }
      else { s = (err.toString ? err.toString() : String(err)); res.ok = false; }
      if (err.traceback && err.traceback.length && !res.stopped){
        var tb = err.traceback[0]; if (tb && tb.lineno && s.indexOf("line") < 0) s += " (" + tb.lineno + "行目)";
        res.line = tb && tb.lineno;
      }
      res.msg = s; res.hint = res.ok ? "" : hint(s);
    }
    if (state.hw && state.hw.onEnd) state.hw.onEnd();
    return res;
  }
  function stop(){
    if (!state.running) return;
    state.stopReq = true; // KeyboardInterrupt を投げる
    var id = state.runId;
    setTimeout(function(){ if (state.running && id === state.runId) state.killReq = true; }, 1500);
  }
  function pushEdge(pin, level, off){ if (state.running) state.events.push({ pin: pin, level: level ? 1 : 0, t: now() + (off || 0) }); }
  return { run: run, stop: stop, pushEdge: pushEdge, _hwModule: hwModule, isRunning: function(){ return state.running; } };
})();
