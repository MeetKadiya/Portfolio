// Entry point: configures Phaser 3, browser visibility/focus pause, and CrazyGames ad hooks
import { S } from './systems/Services.js';
import { Crazy } from './systems/Crazy.js';
import { BootScene } from './scenes/BootScene.js';
import { LoadingScene } from './scenes/LoadingScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { GameScene } from './scenes/GameScene.js';
import { UpgradeScene } from './scenes/UpgradeScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#05060d',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, LoadingScene, MenuScene, StoryScene, GameScene, UpgradeScene, GameOverScene],
};

const game = new Phaser.Game(config);
S.game = game;

// Browser focus & tab visibility handling
function pauseActiveGame() {
  const gs = game.scene.getScene('GameScene');
  if (gs && gs.scene.isActive() && !gs.ended) gs.togglePause(true);
  S.sound.suspend();
}

// CrazyGames platform muteAudio setting overrides local audio
if (Crazy.platformMute) S.sound.setPlatformMute(true);
Crazy.onMuteChange = (muted) => {
  S.sound.setPlatformMute(muted);
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseActiveGame();
  else if (!Crazy.isMuted()) S.sound.resume();
});

window.addEventListener('blur', () => {
  const gs = game.scene.getScene('GameScene');
  if (gs && gs.scene.isActive() && !gs.ended) gs.togglePause(true);
});

// CrazyGames rewarded/midgame ad mute/pause callbacks
Crazy.onAdStart = () => {
  pauseActiveGame();
};
Crazy.onAdEnd = () => {
  if (!document.hidden && !Crazy.isMuted()) S.sound.resume();
};

// Prevent accidental scroll / context menu during gameplay
window.addEventListener('contextmenu', (e) => {
  if (e.target && e.target.tagName === 'CANVAS') e.preventDefault();
});
