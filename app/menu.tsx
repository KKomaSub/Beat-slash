import { useEffect, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  Music2,
  Clock3,
  Trophy,
  Volume2,
  VolumeX,
  Settings,
  Play,
  UsersRound,
  CircleHelp,
  Snowflake,
  Flower2,
  Sun,
  Leaf,
  Pause,
  ChevronRight,
  X,
  Check,
} from 'lucide-react';
import { tracks, duration, lengthOf, levels, titles, seasons } from './rules';
import { audio } from './sound';

export const icons = [Snowflake, Flower2, Sun, Leaf];
export function Cover({ song, playing }: { song: number; playing?: boolean }) {
  return (
    <div className={'cover album' + song}>
      {playing !== undefined && (playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />)}
    </div>
  );
}
export function Bars({ diff }: { diff: number }) {
  return (
    <span className={'bars diff' + diff}>
      {[0, 1, 2].map((x) => (
        <i key={x} style={{ opacity: x <= diff ? 1 : 0.28 }} />
      ))}
    </span>
  );
}
export function Track({ song, playing }: { song: number; playing?: boolean }) {
  return (
    <>
      <Cover song={song} playing={playing} />
      <div className="trackinfo">
        <strong>{tracks[song].name}</strong>
        <div className="meta">
          <Music2 />
          {tracks[song].bpm} BPM <Clock3 />
          {duration(lengthOf(song))}
        </div>
      </div>
    </>
  );
}
export function Floaters({ theme }: { theme: number }) {
  return (
    <div aria-hidden="true" className="drift">
      {Array.from({ length: theme === 3 ? 14 : 47 }, (_, i) => {
        const r = (i * 37.178) % 100,
          t = (i * 17.71) % 20;
        return (
          <span
            key={i}
            style={{
              left: r + '%',
              animationDelay: -t * 1.25 + 's',
              animationDuration: 9 + (i % 11) * 1.3 + 's',
              width: (i % 6) + 2 + 'px',
              height: (i % 6) + 2 + 'px',
              opacity: 0.38 + (i % 7) * 0.09,
            }}
          />
        );
      })}
    </div>
  );
}
export function Header({
  theme,
  mute,
  toggle,
  go,
}: {
  theme: number;
  mute: boolean;
  toggle: () => void;
  go: (s: string) => void;
}) {
  const Theme = icons[theme];
  return (
    <header>
      <button
        className="glass tag"
        onClick={() => go('theme')}
        aria-label={'테마 선택 ' + titles[theme]}
      >
        <Theme />
        {titles[theme]}
        <ChevronDown size={17} />
      </button>
      <nav>
        <button
          className="glass round cup"
          aria-label="내 기록"
          title="내 기록"
          onClick={() => go('record')}
        >
          <Trophy />
        </button>
        <button
          className="glass round"
          title={mute ? '소리 켜기' : '소리 끄기'}
          aria-label={mute ? '소리 켜기' : '소리 끄기'}
          onClick={toggle}
        >
          {mute ? <VolumeX /> : <Volume2 />}
        </button>
        <button className="glass round" title="설정" aria-label="설정" onClick={() => go('settings')}>
          <Settings />
        </button>
      </nav>
    </header>
  );
}
export function Menu({
  song,
  diff,
  go,
  solo,
}: {
  song: number;
  diff: number;
  go: (s: string) => void;
  solo: () => void;
}) {
  return (
    <div className="home">
      <div className="wordmark">
        <div className="floater leftGift">
          <img src="/art/gift0.webp" alt="" />
          <span className="shimmer" />
        </div>
        <div className="floater rightGift">
          <img src="/art/gift1.webp" alt="" />
          <span className="shimmer" />
        </div>
        <img className="logo" src="/art/logo.webp" alt="BEAT SLASH" fetchPriority="high" />
        <i className="twinkle" />
        <i className="twinkle second" />
      </div>
      <section className="mainPanel" aria-label="게임 메뉴">
        <div className="chooser">
          <button
            className="trackpick"
            onClick={() => go('song')}
            aria-label={'곡 선택 ' + tracks[song].name}
          >
            <Track song={song} />
            <ChevronDown className="chev" />
          </button>
          <i className="divider" />
          <button className="diffpick" onClick={() => go('diff')} aria-label={'난이도 ' + levels[diff]}>
            <Bars diff={diff} />
            {levels[diff]}
            <ChevronDown className="chev" />
          </button>
        </div>
        <div className="startbuttons">
          <button className="gamebtn gold" onClick={solo}>
            <Play fill="currentColor" strokeWidth={3} />
            혼자 하기
          </button>
          <button className="gamebtn blue" onClick={() => go('vs')}>
            <UsersRound strokeWidth={2.7} />
            대결하기
          </button>
        </div>
      </section>
      <button className="help" onClick={() => go('help')}>
        <CircleHelp size={20} />
        게임 방법
      </button>
    </div>
  );
}
export function Modal({
  title,
  children,
  back,
  small = false,
}: {
  title: string;
  children: ReactNode;
  back?: () => void;
  small?: boolean;
}) {
  return (
    <div
      className="shade"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget && back) back();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={'modal' + (small ? ' narrow' : '')}
      >
        <div className="title">
          <h2>{title}</h2>
          {back && (
            <button className="close" aria-label="닫기" onClick={back}>
              <X />
            </button>
          )}
        </div>
        {children}
      </section>
    </div>
  );
}
export function Songs({
  song,
  pick,
  notify,
}: {
  song: number;
  pick: (song: number) => void;
  notify: (s: string) => void;
}) {
  const [preview, play] = useState(-1);
  useEffect(() => {
    let on = true;
    if (preview !== -1) {
      audio
        .unlock()
        .then(() => audio.load(preview))
        .then((buf) => {
          if (on) audio.play(buf, (32 * 60) / tracks[preview].bpm, 12, () => play(-1));
        })
        .catch(() => {
          if (on) {
            notify('음악을 불러오지 못했습니다');
            play(-1);
          }
        });
    }
    return () => {
      on = false;
      audio.stop();
    };
  }, [preview]);
  return (
    <div className="list">
      {tracks.map((t, i) => (
        <div key={i} className={'pick row ' + (song === i ? 'active' : '')}>
          <button
            className="preview"
            title="미리 듣기"
            aria-label={t.name + (preview === i ? ' 멈추기' : ' 미리 듣기')}
            onClick={() => play(i === preview ? -1 : i)}
          >
            <Cover song={i} playing={preview === i} />
          </button>
          <button className="songselect" onClick={() => pick(i)}>
            <div className="trackinfo">
              <strong>{t.name}</strong>
              <div className="meta">
                {t.bpm} BPM <Clock3 />
                {duration(lengthOf(i))}
              </div>
            </div>
            {song === i ? <Check /> : <ChevronRight />}
          </button>
        </div>
      ))}
    </div>
  );
}
export function LevelPicker({ diff, pick }: { diff: number; pick: (n: number) => void }) {
  return (
    <div className="list">
      {levels.map((l, i) => (
        <button className={'pick ' + (i === diff ? 'active' : '')} key={i} onClick={() => pick(i)}>
          <Bars diff={i} />
          <b>{l}</b>
          <small>{['기본 박자', '연속 베기', '빠른 연속 베기'][i]}</small>
          {i === diff && <Check />}
        </button>
      ))}
    </div>
  );
}
export function Themes({
  theme,
  auto,
  pick,
}: {
  theme: number;
  auto: boolean;
  pick: (n: number) => void;
}) {
  return (
    <>
      <button className={'pick auto ' + (auto ? 'active' : '')} onClick={() => pick(-1)}>
        <span>지역에 맞춰 자동 선택</span>
        {auto && <Check />}
      </button>
      <div className="themes">
        {seasons.map((t, i) => {
          const Icon = icons[i];
          return (
            <button
              key={t}
              aria-label={titles[i]}
              style={{
                backgroundImage: 'linear-gradient(#11295900,#071a45c9),url(/art/' + t + '.webp)',
              }}
              className={'themeCard ' + (i === theme ? 'selected' : '')}
              onClick={() => pick(i)}
            >
              {i === theme && <Check className="chosen" />}
              <Icon />
              {titles[i]}
            </button>
          );
        })}
      </div>
    </>
  );
}
