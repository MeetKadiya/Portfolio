// BootScene: detects input capabilities, initializes CrazyGames SDK, launches LoadingScene
import { isTouchDevice } from '../utils.js';
import { Crazy } from '../systems/Crazy.js';
import { S } from '../systems/Services.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    S.touch = isTouchDevice();
    Crazy.loadingStart();
    // Init SDK in background so loading screen never stalls offline
    Crazy.init();
    this.scene.start('LoadingScene');
  }
}
