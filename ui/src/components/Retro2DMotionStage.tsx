export type RetroSpriteScene =
  | 'classic'
  | 'mariokart'
  | 'clash'
  | 'travel'
  | 'sports'
  | 'media'
  | 'finance'
  | 'fight-mario'
  | 'fight-axem'
  | 'fight-clash'
  | 'none';

interface Retro2DMotionStageProps {
  /** 'overlay' for Z Fold 6; 'desktop' scales lanes across PC/ultrawide monitors without changing background */
  variant?: 'overlay' | 'desktop';
  /** Per-page character animation cast */
  scene?: RetroSpriteScene;
  /** Energizes DK & Diddy boombox groove when audio playback is active */
  audioActive?: boolean;
}

// Rendered left-to-right in DOM so when driving left -> right across the screen,
// Toad enters and leads 1st, followed in exact order by Yoshi, Luigi, Mario, Peach, DK, Koopa Troopa, Bowser.
const SMK_PACK_BACK_TO_FRONT = [
  { id: 'bowser', src: './sprites/smk/08-bowser.png', lane: 'low', delay: '0.00s' },
  { id: 'koopa', src: './sprites/smk/07-koopa.png', lane: 'high', delay: '0.07s' },
  { id: 'dk', src: './sprites/smk/06-dk.png', lane: 'low', delay: '0.14s' },
  { id: 'peach', src: './sprites/smk/05-peach.png', lane: 'high', delay: '0.04s' },
  { id: 'mario', src: './sprites/smk/04-mario.png', lane: 'low', delay: '0.11s' },
  { id: 'luigi', src: './sprites/smk/03-luigi.png', lane: 'high', delay: '0.02s' },
  { id: 'yoshi', src: './sprites/smk/02-yoshi.png', lane: 'low', delay: '0.09s' },
  { id: 'toad', src: './sprites/smk/01-toad.png', lane: 'high', delay: '0.05s' },
] as const;

export function Retro2DMotionStage({
  variant = 'overlay',
  scene = 'classic',
  audioActive = false,
}: Retro2DMotionStageProps) {
  if (scene === 'none') return null;
  return (
    <div
      className={`oneui-sprite-parade is-${variant} is-scene-${scene}${audioActive ? ' is-audio-live' : ''}`}
      aria-hidden="true"
    >
      {scene === 'classic' && (
        <>
          {/* Upper layer: Knuckles gliding left -> right */}
          <img
            src="./sprites/knuckles-glide.gif"
            alt=""
            className="oneui-sprite-runner is-knuckles"
          />

          {/* Middle layer: Sonic 2 — Sonic & Tails running left -> right */}
          <div className="oneui-sprite-duo is-sonic-duo">
            <img
              src="./sprites/tails-run.gif"
              alt=""
              className="oneui-sprite-img is-tails"
            />
            <img
              src="./sprites/sonic-run.gif"
              alt=""
              className="oneui-sprite-img is-sonic"
            />
          </div>

          {/* Lower layer: DKC2 — Diddy Kong & Dixie Kong running left -> right */}
          <div className="oneui-sprite-duo is-dkc-duo">
            <img
              src="./sprites/dixie-run.gif"
              alt=""
              className="oneui-sprite-img is-dixie"
            />
            <img
              src="./sprites/diddy-run.gif"
              alt=""
              className="oneui-sprite-img is-diddy"
            />
          </div>
        </>
      )}

      {scene === 'mariokart' && (
        <div className="oneui-smk-pack" data-order="toad-yoshi-luigi-mario-peach-dk-koopa-bowser">
          {SMK_PACK_BACK_TO_FRONT.map((racer) => (
            <img
              key={racer.id}
              src={racer.src}
              alt=""
              className={`oneui-sprite-img oneui-smk-racer is-lane-${racer.lane}`}
              style={{ animationDelay: racer.delay }}
              data-racer={racer.id}
            />
          ))}
        </div>
      )}

      {scene === 'clash' && (
        <div className="oneui-clash-stage">
          <img
            src="./sprites/clash/sonic-vs-shadow.gif"
            alt=""
            className="oneui-sprite-img oneui-clash-gif"
          />
        </div>
      )}

      {scene === 'travel' && (
        <>
          {/* Upper altitude: Star Fox Arwing banking left -> right */}
          <img
            src="./sprites/travel/starfox-arwing.png"
            alt=""
            className="oneui-sprite-runner is-arwing"
          />

          {/* Mid altitude: Sonic 2 Sonic & Tails riding the Tornado biplane left -> right */}
          <img
            src="./sprites/travel/sonic2-tornado.gif"
            alt=""
            className="oneui-sprite-runner is-tornado"
          />

          {/* Lower altitude: Kirby riding the Warp Star left -> right */}
          <img
            src="./sprites/travel/kirby-warpstar.gif"
            alt=""
            className="oneui-sprite-runner is-kirby"
          />
        </>
      )}

      {scene === 'sports' && (
        <div className="oneui-tennis-court-stage">
          <img
            src="./sprites/sports/babymario-tennis.png"
            alt=""
            className="oneui-tennis-player is-babymario"
          />
          <img
            src="./sprites/sports/tennis-ball.png"
            alt=""
            className="oneui-tennis-ball"
          />
          <img
            src="./sprites/sports/yoshi-tennis.png"
            alt=""
            className="oneui-tennis-player is-yoshi"
          />
        </div>
      )}

      {scene === 'finance' && (
        <>
          {/* Finance page exclusive: Sonic & Tails collecting authentic Sega Genesis Sonic 2 Gold Rings */}
          <div className="oneui-sonic-ring-lane">
            {[1, 2, 3, 4, 5].map((n) => (
              <img
                key={n}
                src="./sprites/sonic-ring.gif"
                alt=""
                className={`oneui-sprite-img oneui-sonic-ring is-ring-${n}`}
              />
            ))}
          </div>
          <div className="oneui-sprite-duo is-sonic-duo">
            <img
              src="./sprites/tails-run.gif"
              alt=""
              className="oneui-sprite-img is-tails"
            />
            <img
              src="./sprites/sonic-run.gif"
              alt=""
              className="oneui-sprite-img is-sonic"
            />
          </div>
        </>
      )}

      {scene === 'media' && (
        <div className={`oneui-media-groove-stage${audioActive ? ' is-playing' : ''}`}>
          <img
            src="./sprites/media/dk-dkc1-boombox-bg.gif"
            alt=""
            className="oneui-sprite-img is-dk1-boombox-bg"
          />
          <img
            src="./sprites/media/diddy-boombox-bg.gif"
            alt=""
            className="oneui-sprite-img is-diddy-boombox-bg"
          />
        </div>
      )}

      {scene === 'fight-mario' && (
        <div className="oneui-fight-stage is-mario">
          <img
            src="./sprites/fights/smbz-mecha-vs-mario.gif"
            alt=""
            width={240}
            height={109}
            className="oneui-sprite-img oneui-fight-gif"
          />
        </div>
      )}

      {scene === 'fight-axem' && (
        <div className="oneui-fight-stage is-axem">
          <img
            src="./sprites/fights/smbz-mecha-vs-axem-sky.gif"
            alt=""
            width={228}
            height={156}
            className="oneui-sprite-img oneui-fight-gif"
          />
        </div>
      )}

      {scene === 'fight-clash' && (
        <div className="oneui-fight-stage is-clash">
          <img
            src="./sprites/fights/smbz-axem-clash.gif"
            alt=""
            width={228}
            height={156}
            className="oneui-sprite-img oneui-fight-gif"
          />
        </div>
      )}
    </div>
  );
}
