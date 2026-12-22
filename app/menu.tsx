import { type ReactNode } from 'react';
import {
  ChevronDown,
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
  X,
  Check,
} from 'lucide-react';
import { levels, titles, seasons } from './rules';

export const icons = [Snowflake, Flower2, Sun, Leaf];
export function Bars({ diff }: { diff: number }) {
  return (
    <span className={'bars diff' + diff}>
      {[0, 1, 2].map((x) => (
        <i key={x} style={{ opacity: x <= diff ? 1 : 0.28 }} />
      ))}
    </span>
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
  theme,
  pick,
  diff,
  go,
  solo,
}: {
  theme: number;
  pick: (n: number) => void;
  diff: number;
  go: (s: string) => void;
  solo: () => void;
}) {
  return (
    <div className="home">
      <div className="wordmark">
        <div className="floater leftGift">
          <img src={theme === 0 ? '/art/gift0.webp' : '/art/knight.webp'} alt="" />
          <span className="shimmer" />
        </div>
        <div className="floater rightGift">
          <img src={'/art/slime' + theme + '.webp'} alt="" />
          <span className="shimmer" />
        </div>
        <img className="logo" src="/art/logo.webp" alt="BEAT SLASH" fetchPriority="high" />
        <i className="twinkle" />
        <i className="twinkle second" />
      </div>
      <section className="mainPanel" aria-label="게임 메뉴">
        <div className="chooser levels" role="group" aria-label="난이도">
          {levels.map((name, i) => (
            <button key={i} aria-pressed={diff === i} onClick={() => pick(i)}>
              <Bars diff={i} />
              {name}
            </button>
          ))}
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
