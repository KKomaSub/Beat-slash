import { createRoot } from 'react-dom/client';
import { useEffect, useState, useRef } from 'react';
import {
  Play,
  UsersRound,
  Smartphone,
  Globe2,
  Pause,
  Copy,
  Plus,
  Trophy,
  RotateCcw,
  House,
  ChevronRight,
  Link2,
  LoaderCircle,
  LogOut,
  Hand,
  Music2,
  Volume2,
  Vibrate,
  Monitor,
  Maximize2,
  Clock3,
  AudioLines,
} from 'lucide-react';
import {
  tracks,
  seasons,
  levels,
  accuracy,
  season,
  southern,
  type Stats,
  type Lobby,
  type Participant,
} from './rules';
import { defaults, audio, initGifts, type Options } from './sound';
import { Stage, type Run } from './stage';
import { Menu, Header, Floaters, LevelPicker, Songs, Themes, Track, Bars, Modal, Cover } from './menu';
import { Online } from './net';
import './style.css';

function read<T>(key: string, alt: T): T {
  try {
    return JSON.parse(localStorage.getItem('bs-' + key) || 'null') ?? alt;
  } catch {
    return alt;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem('bs-' + key, JSON.stringify(value));
  } catch {}
}
const localeSouth = () => southern(Intl.DateTimeFormat().resolvedOptions().timeZone || '');
const month = () => new Date().getMonth() + 1;
const fmt = (n: number) => n.toLocaleString('en-US');
const roomParam = new URL(location.href).searchParams.get('room') || '';
function link(room: string) {
  return location.origin + '/?room=' + room;
}
const calc = (s: Stats) =>
  accuracy(s) === 100
    ? 'S+'
    : accuracy(s) >= 95
      ? 'S'
      : accuracy(s) >= 85
        ? 'A'
        : accuracy(s) >= 70
          ? 'B'
          : accuracy(s) >= 50
            ? 'C'
            : 'D';
const key = (song: number, diff: number) => song + '-' + diff;
const ranked = (a: Participant, b: Participant) =>
  Number(a.left && !a.done) - Number(b.left && !b.done) || b.score - a.score || b.best - a.best;
function Choices({ items, value, pick }: { items: string[]; value: number; pick: (n: number) => void }) {
  return (
    <div className="choices">
      {items.map((s, i) => (
        <button key={i} className={value === i ? 'sel' : ''} onClick={() => pick(i)}>
          {s}
        </button>
      ))}
    </div>
  );
}
function Toggle({ value, toggle, label }: { value: boolean; toggle: () => void; label: string }) {
  return (
    <button
      className={'switch ' + (value ? 'on' : '')}
      aria-label={label}
      role="switch"
      aria-checked={value}
      onClick={toggle}
    >
      <i />
    </button>
  );
}
function App() {
  const [pref, setPref] = useState<Options>(() => ({
    ...defaults,
    motion: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...read('options', {}),
  }));
  const [trackId, setSong] = useState(() => read<number>('song', -1)),
    [diff, setDiff] = useState(() => read<number>('diff', 1));
  const [locked, setLocked] = useState(() => read('season', -1)),
    [current, setCurrent] = useState(() => season(month(), localeSouth()));
  const theme = locked === -1 ? current : locked;
  const song = tracks[trackId] ? trackId : [0, 1, 1, 2][theme];
  const [view, setView] = useState(/^\d{6}$/.test(roomParam) ? 'online' : '');
  const [active, setActive] = useState<Run | null>(null),
    [busy, setBusy] = useState(''),
    [toast, setToast] = useState('');
  const [num, setNum] = useState(2),
    [opposed, setOpposed] = useState(false);
  const [code, putCode] = useState(roomParam.replace(/\D/g, '').slice(0, 6)),
    [nick, setNick] = useState(() => read('nick', ''));
  const [scores, setScores] = useState<Record<string, Stats>>(() => read('scores', {})),
    [rec, setRec] = useState(diff);
  const [res, setRes] = useState<Stats[]>([]),
    [record, setRecord] = useState(false);
  const [room, setRoom] = useState<Lobby | null>(null),
    [reconn, setReconn] = useState(false);
  const mount = useRef<HTMLCanvasElement>(null),
    stage = useRef<Stage | null>(null),
    socket = useRef<Online | null>(null);
  const timeout = useRef(0),
    loading = useRef(0),
    started = useRef(0),
    loaded = useRef(0);
  const [ratio, setRatio] = useState(innerWidth / innerHeight);
  const landscape = ratio >= (num === 3 ? 1.45 : 1);
  const audioBuff = useRef<AudioBuffer | null>(null);
  const player = room?.players.find((p) => p.id === room.me),
    host = !!room && room.host === room.me;
  const sorted = room ? [...room.players].sort(ranked) : [];
  function notify(msg: string) {
    clearTimeout(timeout.current);
    setToast(msg);
    timeout.current = window.setTimeout(() => setToast(''), 2450);
  }
  function go(v: string) {
    if (v === 'record') setRec(diff);
    setView(v);
    setToast('');
  }
  function settings(change: Partial<Options>) {
    const options = { ...pref, ...change };
    setPref(options);
    save('options', options);
    audio.set(options);
  }
  useEffect(() => {
    audio.set(pref);
    const resize = () => setRatio(innerWidth / innerHeight);
    window.addEventListener('resize', resize);
    let south = localeSouth();
    const update = () => setCurrent(season(month(), south));
    fetch('/region', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ south?: boolean }>)
      .then((v) => {
        if (typeof v.south === 'boolean') {
          south = v.south;
          update();
        }
      })
      .catch(() => {});
    const timer = setInterval(update, 60000);
    const load = window.setTimeout(() => {
      void initGifts().catch(() => {});
    }, 500);
    const leaving = () => {
      socket.current?.close();
    };
    const clicked = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('button') && !audio.prefs.mute) {
        audio
          .unlock()
          .then(() => {
            if (!stage.current) audio.hit(4);
          })
          .catch(() => {});
      }
    };
    window.addEventListener('click', clicked, true);
    window.addEventListener('pagehide', leaving);
    return () => {
      clearTimeout(load);
      clearInterval(timer);
      window.removeEventListener('pagehide', leaving);
      window.removeEventListener('click', clicked, true);
      window.removeEventListener('resize', resize);
      stage.current?.stop();
      leaving();
    };
  }, []);
  function exit() {
    loading.current++;
    stage.current?.stop();
    stage.current = null;
    socket.current?.close();
    socket.current = null;
    setReconn(false);
    started.current = loaded.current = 0;
    audioBuff.current = null;
    setRoom(null);
    setBusy('');
    setActive(null);
    setRes([]);
    go('');
    audio.stop();
    if (location.search) history.replaceState(null, '', location.pathname);
  }
  function pause() {
    if (!stage.current) return;
    if (stage.current.run.online) setView('leave');
    else {
      stage.current.pause();
      setView('pause');
    }
  }
  function start(run: Run, buf: AudioBuffer) {
    if (!mount.current) return;
    stage.current?.stop();
    stage.current = null;
    setRes([]);
    setActive(run);
    setBusy('');
    go('');
    const finish = (list: Stats[]) => {
      stage.current = null;
      setRes(list);
      setRecord(false);
      setView('result');
      if (!run.online && run.count === 1) {
        const k = key(run.song, run.diff),
          s = list[0];
        const all = read<Record<string, Stats>>('scores', {});
        if (s.score > 0 && s.score > (all[k]?.score || 0)) {
          all[k] = s;
          save('scores', all);
          setScores(all);
          setRecord(true);
        }
      }
      if (list.some((s) => s.score > 0)) {
        audio.hit(5);
        audio.hit(5, 9, 0.12);
        audio.hit(5, 18, 0.23);
      }
    };
    stage.current = new Stage(mount.current, run, buf, finish, pause, (m, f) =>
      socket.current?.report(m, f),
    );
  }
  async function prepare(count: number) {
    const id = ++loading.current;
    setBusy('곡 불러오는 중');
    try {
      await audio.unlock();
      if (loading.current !== id) return;
      const [buf] = await Promise.all([audio.load(song), initGifts()]);
      if (loading.current === id) start({ song, diff, count, opposed, online: false }, buf);
    } catch {
      if (loading.current === id) {
        setBusy('');
        notify('곡을 불러오지 못했습니다. 다시 시도하세요');
      }
    }
  }
  async function connect(newRoom: boolean) {
    if (!newRoom && !/^\d{6}$/.test(code)) {
      notify('방 코드 여섯 자리를 입력하세요');
      return;
    }
    const name = nick.trim() || '플레이어';
    save('nick', nick.trim());
    setBusy('접속 중');
    const id = ++loading.current;
    started.current = loaded.current = 0;
    try {
      await audio.unlock();
      if (loading.current !== id) return;
      const client = new Online(
        name,
        newRoom ? '' : code,
        song,
        diff,
        changed,
        (message, fatal) => {
          if (client !== socket.current) return;
          if (fatal) {
            exit();
            setView('online');
          }
          notify(message);
        },
        setReconn,
      );
      socket.current = client;
      async function changed(l: Lobby) {
        if (client !== socket.current) return;
        setRoom(l);
        setBusy('');
        if (!l.start) {
          if (started.current) {
            stage.current?.stop();
            stage.current = null;
            started.current = 0;
            setRes([]);
            setActive(null);
          }
          setView('room');
        }
        if (l.round !== loaded.current) {
          loaded.current = l.round;
          try {
            const [buf] = await Promise.all([audio.load(l.song), initGifts()]);
            if (socket.current !== client || l.round !== loaded.current) return;
            audioBuff.current = buf;
            client.send('ready', { value: true });
          } catch {
            if (socket.current === client) {
              exit();
              notify('곡을 불러오지 못했습니다');
            }
          }
        }
        if (l.start && started.current !== l.round && audioBuff.current && socket.current === client) {
          started.current = l.round;
          start(
            { song: l.song, diff: l.diff, online: true, opposed: false, count: 1, start: client.start },
            audioBuff.current,
          );
        }
      }
    } catch {
      setBusy('');
      notify('대결방에 연결할 수 없습니다');
    }
  }
  function closeSheet() {
    if (busy) {
      loading.current++;
      setBusy('');
      socket.current?.close();
      socket.current = null;
      return;
    }
    if (view === 'pause') {
      audio.unlock().then(() => stage.current?.resume());
      go('');
      return;
    }
    if (view === 'leave') {
      go('');
      return;
    }
    if (view === 'room' || view === 'result') {
      exit();
      return;
    }
    go(view === 'online' || view === 'split' ? 'vs' : '');
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.repeat) return;
      if (view) {
        e.stopImmediatePropagation();
        closeSheet();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify('복사했습니다');
    } catch {
      const input = document.createElement('textarea');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      const success = document.execCommand('copy');
      input.remove();
      notify(success ? '복사했습니다' : '코드를 직접 입력하세요');
    }
  }
  const option = (k: 'vibrate' | 'motion' | 'lite', s: string, icon: React.ReactNode) => (
    <div className="setting">
      {icon}
      {s}
      <Toggle label={s} value={pref[k]} toggle={() => settings({ [k]: !pref[k] })} />
    </div>
  );
  const volume = (k: 'music' | 'fx' | 'offset', s: string, icon: React.ReactNode) => (
    <label className="setting">
      {icon}
      {s}
      <input
        type="range"
        aria-label={s}
        min={k === 'offset' ? -200 : 0}
        max={k === 'offset' ? 200 : 100}
        step={k === 'offset' ? 5 : 1}
        value={pref[k]}
        onChange={(e) => settings({ [k]: +e.target.value, ...(k === 'offset' ? {} : { mute: false }) })}
      />
      <small>
        {pref[k]}
        {k === 'offset' ? 'ms' : '%'}
      </small>
    </label>
  );
  const modal = (name: string, inner: React.ReactNode, small = false) => (
    <Modal title={name} back={closeSheet} small={small}>
      {inner}
    </Modal>
  );
  const localResults = res
    .map((s, i) => ({
      name: 'P' + (i + 1),
      score: s.score,
      best: s.best,
      acc: accuracy(s),
      left: false,
      done: true,
      ready: true,
      id: String(i),
    }))
    .sort(ranked);
  const sheet = () => {
    if (busy)
      return modal(
        busy,
        <div className="loading">
          <LoaderCircle className="spin" />
        </div>,
        true,
      );
    switch (view) {
      case 'song':
        return modal(
          '곡 선택',
          <Songs
            song={song}
            notify={notify}
            pick={(n) => {
              setSong(n);
              save('song', n);
              go('');
            }}
          />,
        );
      case 'diff':
        return modal(
          '난이도',
          <LevelPicker
            diff={diff}
            pick={(n) => {
              setDiff(n);
              save('diff', n);
              go('');
            }}
          />,
          true,
        );
      case 'theme':
        return modal(
          '계절 테마',
          <Themes
            theme={theme}
            auto={locked === -1}
            pick={(n) => {
              setLocked(n);
              save('season', n);
              go('');
            }}
          />,
        );
      case 'settings':
        return modal(
          '설정',
          <>
            {volume('music', '음악', <Music2 />)}
            {volume('fx', '효과음', <Volume2 />)}
            {volume('offset', '판정 보정', <Clock3 />)}
            {option('vibrate', '타격 진동', <Vibrate />)}
            {option('motion', '화면 흔들림', <AudioLines />)}
            {option('lite', '저사양 모드', <Monitor />)}
            {document.fullscreenEnabled && (
              <button
                className="setting full"
                onClick={() => {
                  if (document.fullscreenElement) void document.exitFullscreen();
                  else
                    document.documentElement
                      .requestFullscreen()
                      .catch(() => notify('전체 화면을 사용할 수 없습니다'));
                }}
              >
                <Maximize2 />
                전체 화면
                <ChevronRight />
              </button>
            )}
          </>,
        );
      case 'record':
        return modal(
          '내 최고 기록',
          <>
            <Choices items={levels} value={rec} pick={setRec} />
            <div className="list record">
              {tracks.map((s, i) => {
                const best = scores[key(i, rec)];
                return (
                  <div key={i} className="pick">
                    <Cover song={i} />
                    <div className="trackinfo">
                      <strong>{s.name}</strong>
                      <small>{best ? fmt(best.score) + '점' : '기록 없음'}</small>
                    </div>
                    {best && <em className="medal">{calc(best)}</em>}
                  </div>
                );
              })}
            </div>
          </>,
        );
      case 'help':
        return modal(
          '게임 방법',
          <>
            <div className="demo">
              <span />
              <img src="/art/gift0.webp" alt="" />
              <i />
              <Hand />
            </div>
            <div className="how">
              <b>선물이 빛나는 선에 닿으면</b> 손가락이나 마우스로 베세요. 연결된 두 선물은 한 번에 벨 수
              있어요.
            </div>
            <div className="shortcut">
              <span>키보드</span>
              {['D', 'F', 'J', 'K'].map((i) => (
                <kbd key={i}>{i}</kbd>
              ))}
            </div>
            <button className="action" onClick={closeSheet}>
              확인
            </button>
          </>,
        );
      case 'vs':
        return modal(
          '대결하기',
          <div className="list">
            <button className="pick mode" onClick={() => go('online')}>
              <div className="badge">
                <Globe2 />
              </div>
              <div className="trackinfo">
                <strong>온라인 대결</strong>
                <small>2~4인</small>
              </div>
              <ChevronRight />
            </button>
            <button className="pick mode" onClick={() => go('split')}>
              <div className="badge purple">
                <Smartphone />
              </div>
              <div className="trackinfo">
                <strong>화면 분할</strong>
                <small>한 기기에서 2~4인</small>
              </div>
              <ChevronRight />
            </button>
          </div>,
        );
      case 'split':
        return modal(
          '화면 분할',
          <>
            <div className={'layoutDemo p' + num + (landscape ? ' wide' : '')}>
              {Array.from({ length: num }, (_, i) => (
                <i
                  key={i}
                  style={{
                    transform:
                      opposed && (num === 4 || (!landscape && num >= 2)) && i < (num === 2 ? 1 : 2)
                        ? 'rotate(180deg)'
                        : undefined,
                  }}
                >
                  P{i + 1}
                </i>
              ))}
            </div>
            <Choices items={['2인', '3인', '4인']} value={num - 2} pick={(i) => setNum(i + 2)} />
            {(num === 4 || (!landscape && num >= 2)) && (
              <div className="setting">
                <Smartphone />
                마주 보기
                <Toggle value={opposed} label="마주 보기" toggle={() => setOpposed(!opposed)} />
              </div>
            )}
            <button className="action" onClick={() => prepare(num)}>
              <Play fill="currentColor" />
              대결 시작
            </button>
          </>,
        );
      case 'online':
        return modal(
          '온라인 대결',
          <>
            <input
              className="input"
              aria-label="닉네임"
              placeholder="닉네임"
              maxLength={10}
              value={nick}
              onChange={(e) => setNick(e.target.value)}
            />
            <button className="action" onClick={() => connect(true)}>
              <Plus />방 만들기
            </button>
            <div className="sep">또는</div>
            <form
              className="join"
              onSubmit={(e) => {
                e.preventDefault();
                void connect(false);
              }}
            >
              <input
                className="input"
                placeholder="방 코드 6자리"
                aria-label="방 코드"
                inputMode="numeric"
                value={code}
                maxLength={6}
                onChange={(e) => putCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <button className="action alt">입장</button>
            </form>
          </>,
        );
      case 'room':
        return (
          room &&
          modal(
            '대결 대기실',
            <>
              <div className="roomKey">
                <button onClick={() => copy(room.code)}>
                  {room.code}
                  <Copy size={18} />
                </button>
                <button className="share" onClick={() => copy(link(room.code))}>
                  <Link2 />
                  초대 링크
                </button>
              </div>
              <div className="pick track">
                <Track song={room.song} />
                <Bars diff={room.diff} />
                {levels[room.diff]}
              </div>
              {room.players.map((p) => (
                <div className="member" key={p.id}>
                  <UsersRound />
                  <b>{p.name}</b>
                  {p.id === room.me ? ' (나)' : ''}
                  {p.id === room.host && <span>방장</span>}
                  <small>{!p.online ? '연결 중' : p.ready ? '준비 완료' : '준비 중'}</small>
                </div>
              ))}
              {room.players.length === 1 && <div className="waiting">친구를 기다리는 중</div>}
              {host ? (
                <button
                  className="action"
                  disabled={room.players.length < 2 || !room.players.every((p) => p.online && p.ready)}
                  onClick={() => socket.current?.send('start')}
                >
                  대결 시작
                </button>
              ) : (
                <button
                  className="action alt"
                  disabled={!audioBuff.current}
                  onClick={() => socket.current?.send('ready', { value: !player?.ready })}
                >
                  {player?.ready ? '준비 취소' : '준비'}
                </button>
              )}
            </>,
          )
        );
      case 'leave':
        return modal(
          '대결에서 나갈까요?',
          <div className="two">
            <button className="action alt" onClick={exit}>
              나가기
            </button>
            <button className="action" onClick={closeSheet}>
              계속하기
            </button>
          </div>,
          true,
        );
      case 'pause':
        return modal(
          '일시 정지',
          <>
            <button className="action" onClick={closeSheet}>
              <Play />
              계속하기
            </button>
            <div className="two">
              <button className="action alt" onClick={exit}>
                <House />
                처음으로
              </button>
              <button className="action alt" onClick={() => prepare(active?.count || 1)}>
                <RotateCcw />
                다시 하기
              </button>
            </div>
          </>,
          true,
        );
      case 'result': {
        const s = res[0];
        if (!s || !active) return null;
        const single = !active.online && active.count === 1;
        const list = active.online ? sorted : localResults;
        const pending = active.online && !room?.finished;
        const shared =
          list.length > 1 &&
          list[0].score === list[1].score &&
          list[0].best === list[1].best &&
          !list[1].left;
        const title = single
          ? record
            ? '최고 기록'
            : s.hit[0] === 0
              ? '풀 콤보'
              : '플레이 결과'
          : pending
            ? '점수 집계 중'
            : shared
              ? '공동 우승'
              : '대결 결과';
        return modal(
          title,
          <>
            <div className="caption">
              {tracks[active.song].name}
              <Bars diff={active.diff} />
              {levels[active.diff]}
            </div>
            {single ? (
              <>
                <div className="gradeRow">
                  <em className="medal">{calc(s)}</em>
                  <b>{fmt(s.score)}</b>
                </div>
                <div className="numbers">
                  <span>
                    정확도<b>{accuracy(s)}%</b>
                  </span>
                  <span>
                    최대 콤보<b>{s.best}</b>
                  </span>
                </div>
                <div className="counts">
                  {['PERFECT', 'GREAT', 'GOOD', 'MISS'].map((v, i) => (
                    <div key={v}>
                      {v}
                      <b>{s.hit[3 - i]}</b>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="list ranks">
                {list.map((p, i) => {
                  const first =
                    (!p.left || p.done) && p.score === list[0].score && p.best === list[0].best;
                  return (
                    <div key={p.id} className={'pick ' + (first && !pending ? 'winner' : '')}>
                      {first && !pending ? <Trophy /> : <b>{i + 1}</b>}
                      <div className="trackinfo">
                        <strong>
                          {p.name}
                          {p.id === room?.me ? ' (나)' : ''}
                        </strong>
                        <small>{p.left && !p.done ? '퇴장' : p.acc + '%  /  ' + p.best + ' 콤보'}</small>
                      </div>
                      <b>{fmt(p.score)}</b>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="two">
              <button className="action alt" onClick={exit}>
                <House />
                처음으로
              </button>
              {!active.online ? (
                <button className="action" onClick={() => prepare(active.count)}>
                  <RotateCcw />
                  다시 하기
                </button>
              ) : host ? (
                <button
                  className="action"
                  disabled={pending}
                  onClick={() => socket.current?.send('again')}
                >
                  다시 대결
                </button>
              ) : (
                <span className="waiting">방장 대기 중</span>
              )}
            </div>
          </>,
        );
      }
    }
  };
  return (
    <main
      className={'app ' + seasons[theme] + (active ? ' running' : '') + (pref.motion ? '' : ' still')}
    >
      <div className="sky" style={{ backgroundImage: 'url(/art/' + seasons[theme] + '.webp)' }} />
      {!active && (
        <>
          {!pref.lite && <Floaters theme={theme} />}
          <Header theme={theme} go={go} mute={pref.mute} toggle={() => settings({ mute: !pref.mute })} />
          <Menu song={song} diff={diff} go={go} solo={() => prepare(1)} />
        </>
      )}
      <canvas ref={mount} className="game" aria-label="리듬 베기 게임" />
      {active && !res.length && (
        <button
          className={'pause glass round ' + (active.online ? 'quit' : '')}
          aria-label={active.online ? '대결 나가기' : '일시 정지'}
          onClick={pause}
        >
          {active.online ? <LogOut /> : <Pause fill="currentColor" />}
        </button>
      )}
      {active?.online && !res.length && (
        <div className="live">
          {sorted.map((p) => (
            <div key={p.id} className={p.id === room?.me ? 'me' : ''}>
              <span>{p.name}</span>
              <b>{p.left ? '퇴장' : fmt(p.score)}</b>
            </div>
          ))}
        </div>
      )}
      {sheet()}
      {(toast || reconn) && (
        <div className="toast" role="status">
          {toast || '다시 연결 중'}
        </div>
      )}
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
