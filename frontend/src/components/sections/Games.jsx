import { useCallback, useEffect, useRef, useState } from 'react';
import { games } from '../../data/siteData';
import SectionHeading from '../ui/SectionHeading';
import Badge from '../ui/Badge';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export default function Games() {
  const ref = useScrollReveal();
  const stageRef = useRef(null);
  const [selectedId, setSelectedId] = useState(games[0]?.id ?? '');
  const [playing, setPlaying] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [frameKey, setFrameKey] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const game = games.find((g) => g.id === selectedId) ?? games[0];
  const activeUrl = fastMode && game?.fastPlayUrl ? game.fastPlayUrl : game?.playUrl;

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const launchGame = useCallback((useFast = false) => {
    setFastMode(useFast);
    setShowVideo(false);
    setPlaying(true);
    setFrameKey((k) => k + 1);
  }, []);

  const stopGame = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setPlaying(false);
  }, []);

  const restartGame = useCallback(() => {
    setFrameKey((k) => k + 1);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const selectGame = useCallback((id) => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setSelectedId(id);
    setPlaying(false);
    setFastMode(false);
    setShowVideo(false);
  }, []);

  if (!game) return null;

  return (
    <section id="games" className="py-20 md:py-28 scroll-mt-16" aria-label="Games">
      <div className="container-content">
        <div className="reveal" ref={ref}>
          <SectionHeading
            eyebrow="games"
            title="Playable HTML5 games"
            description="Interactive browser games built from scratch — launch a live preview right here or open in fullscreen."
          />

          {games.length > 1 && (
            <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Select a game">
              {games.map((g) => {
                const isSelected = g.id === game.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => selectGame(g.id)}
                    className={`px-4 py-2 rounded-lg font-mono text-xs border transition-colors ${
                      isSelected
                        ? 'bg-accent/15 border-accent text-accent'
                        : 'bg-surface border-border text-muted hover:text-text hover:border-accent/40'
                    }`}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>
          )}

          <article className="mt-10 card overflow-hidden">
            {/* Stage Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-surface-alt border-b border-border">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded border shrink-0 ${
                    playing
                      ? 'text-gitgreen border-gitgreen/40 bg-gitgreen/10'
                      : 'text-amber border-amber/30 bg-amber/10'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      playing ? 'bg-gitgreen animate-pulse-soft' : 'bg-amber'
                    }`}
                  />
                  {playing ? 'Live' : 'Ready'}
                </span>
                <span className="font-display font-semibold text-sm sm:text-base text-text truncate">
                  {game.title}
                </span>
                {playing && fastMode && (
                  <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-wide text-accent border border-accent/30 rounded px-1.5 py-0.5">
                    Fast Cycle
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {playing && (
                  <>
                    <button
                      type="button"
                      onClick={restartGame}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border text-xs font-mono text-muted hover:text-text hover:border-accent/50 transition-colors"
                      title="Restart game"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border text-xs font-mono text-muted hover:text-text hover:border-accent/50 transition-colors"
                      title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        {isFullscreen ? (
                          <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                        ) : (
                          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                        )}
                      </svg>
                      {isFullscreen ? 'Exit' : 'Fullscreen'}
                    </button>
                    <button
                      type="button"
                      onClick={stopGame}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border text-xs font-mono text-muted hover:text-amber hover:border-amber/50 transition-colors"
                    >
                      Stop
                    </button>
                  </>
                )}

                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-border text-xs font-mono text-accent hover:text-white hover:border-accent/60 transition-colors"
                >
                  New tab
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Interactive 16:9 Live Preview Stage */}
            <div
              ref={stageRef}
              className="relative w-full aspect-video bg-[#05060d] overflow-hidden"
            >
              {playing ? (
                <iframe
                  key={`${game.id}-${frameKey}-${fastMode ? 'fast' : 'std'}`}
                  src={activeUrl}
                  title={`${game.title} — Live HTML5 Game Preview`}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="fullscreen; autoplay"
                  sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-modals"
                />
              ) : (
                <>
                  {showVideo && game.previewVideoUrl ? (
                    <video
                      src={game.previewVideoUrl}
                      poster={game.coverUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={game.coverUrl}
                      alt={`${game.title} cover art`}
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                  )}

                  {/* Scrim overlay for crisp CTA readability */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#05060d]/95 via-[#05060d]/55 to-[#05060d]/35 flex flex-col items-center justify-center p-6 text-center">
                    <p className="font-mono text-xs text-accent tracking-widest uppercase">
                      {game.genre} • {game.year}
                    </p>
                    <h3 className="mt-2 font-display font-bold text-2xl sm:text-4xl text-white tracking-tight">
                      {game.title}
                    </h3>
                    <p className="mt-2 max-w-lg text-sm sm:text-base text-text/85">
                      {game.tagline}
                    </p>

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => launchGame(false)}
                        className="btn-primary text-sm sm:text-base px-6 py-3 shadow-lg shadow-accent/20"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                        Play Live Preview
                      </button>

                      {game.fastPlayUrl && (
                        <button
                          type="button"
                          onClick={() => launchGame(true)}
                          className="btn-secondary text-sm bg-bg/60 backdrop-blur-sm"
                          title="Launch with a faster day/night cycle for quick testing"
                        >
                          Quick Play (Fast Cycle)
                        </button>
                      )}

                      {game.previewVideoUrl && (
                        <button
                          type="button"
                          onClick={() => setShowVideo((v) => !v)}
                          className="btn-secondary text-sm bg-bg/60 backdrop-blur-sm"
                        >
                          {showVideo ? 'Show Cover' : 'Watch Trailer'}
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Game Details & Controls */}
            <div className="p-6 grid lg:grid-cols-5 gap-6 lg:gap-8">
              <div className="lg:col-span-3 flex flex-col">
                <p className="text-muted text-sm leading-relaxed">{game.description}</p>

                {game.modes?.length > 0 && (
                  <div className="mt-5">
                    <h4 className="font-mono text-xs uppercase tracking-wider text-text/90">
                      Game Modes
                    </h4>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {game.modes.map((mode) => (
                        <span
                          key={mode}
                          className="font-mono text-xs px-2.5 py-1 rounded-md bg-accent/10 border border-accent/25 text-accent"
                        >
                          {mode}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  {game.stack.map((s) => (
                    <Badge key={s}>{s}</Badge>
                  ))}
                </div>
              </div>

              {game.controls?.length > 0 && (
                <div className="lg:col-span-2 bg-surface-alt/70 border border-border rounded-lg p-4">
                  <h4 className="font-mono text-xs uppercase tracking-wider text-text/90 mb-3">
                    Controls
                  </h4>
                  <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-y-2 gap-x-4 text-xs">
                    {game.controls.map((c) => (
                      <div key={c.key} className="flex items-center justify-between gap-3">
                        <dt className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-bg border border-border text-text shrink-0">
                          {c.key}
                        </dt>
                        <dd className="text-muted text-right">{c.action}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
