import { useState } from 'react';
import { Coins, Dices, Disc3, Sparkles, X } from 'lucide-react';
import { playBrassClick, playChime } from '../utils/soundFx';

interface DeskDiceWheelModalProps {
  onClose: () => void;
}

const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100];

const WHEEL_PRESETS: Record<string, string> = {
  'Xbox Night': 'Halo, Forza, Starfield, Rocket League, 3D ROM Studio, Elden Ring',
  'Dinner': 'Tacos, Burgers, Sushi, Pizza, Steak, Ramen',
  '@chaseham00': 'Cham GUI Demo, Z Fold 6 Tips, Xbox Mod Showcase, AI Vision Test',
};

export function DeskDiceWheelModal({ onClose }: DeskDiceWheelModalProps) {
  const [tab, setTab] = useState<'dice' | 'wheel' | 'coin'>('dice');
  const [rollResult, setRollResult] = useState<{ sides: number; value: number } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  const [wheelInput, setWheelInput] = useState(WHEEL_PRESETS['Xbox Night']);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelWinner, setWheelWinner] = useState<string>('');
  const [wheelAngle, setWheelAngle] = useState<number>(0);

  const [coinSide, setCoinSide] = useState<'HEADS' | 'TAILS'>('HEADS');
  const [coinFlipping, setCoinFlipping] = useState(false);

  const rollDie = (sides: number) => {
    playBrassClick();
    setRolling(true);
    window.setTimeout(() => {
      const value = Math.floor(Math.random() * sides) + 1;
      setRollResult({ sides, value });
      setRolling(false);
      setHistory((prev) => [`d${sides} → ${value}`, ...prev].slice(0, 8));
      if (value === sides) playChime();
    }, 260);
  };

  const spinWheel = () => {
    const items = wheelInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length < 2) return;
    playBrassClick();
    setWheelSpinning(true);
    const chosen = items[Math.floor(Math.random() * items.length)];
    setWheelAngle((a) => a + 1080 + Math.floor(Math.random() * 360));
    window.setTimeout(() => {
      setWheelWinner(chosen);
      setWheelSpinning(false);
      playChime();
    }, 1100);
  };

  const flipCoin = () => {
    playBrassClick();
    setCoinFlipping(true);
    window.setTimeout(() => {
      const side = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
      setCoinSide(side);
      setCoinFlipping(false);
      playChime();
    }, 520);
  };

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <Dices size={14} strokeWidth={2.4} />
          <span>DESK DICE, DECISION WHEEL &amp; BRASS COIN</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="companion-tabs">
        <button type="button" className={`companion-tab ${tab === 'dice' ? 'active' : ''}`} onClick={() => setTab('dice')}>
          <Dices size={11} strokeWidth={2.2} /> Dice
        </button>
        <button type="button" className={`companion-tab ${tab === 'wheel' ? 'active' : ''}`} onClick={() => setTab('wheel')}>
          <Disc3 size={11} strokeWidth={2.2} /> Wheel
        </button>
        <button type="button" className={`companion-tab ${tab === 'coin' ? 'active' : ''}`} onClick={() => setTab('coin')}>
          <Coins size={11} strokeWidth={2.2} /> Coin
        </button>
      </div>

      {tab === 'dice' && (
        <div className="dice-stage">
          <div className={`dice-readout ${rolling ? 'tumble' : ''} ${rollResult && rollResult.value === rollResult.sides ? 'crit' : ''}`}>
            <span className="dice-big-num tabular">{rollResult ? rollResult.value : '20'}</span>
            <span className="dice-sub">
              {rollResult
                ? rollResult.value === rollResult.sides
                  ? `NAT ${rollResult.sides} CRIT!`
                  : `Rolled d${rollResult.sides}`
                : 'Tap any die below to roll'}
            </span>
          </div>
          <div className="ai-power-prompts">
            {DICE_SIDES.map((s) => (
              <button key={s} type="button" className="metal-btn primary" onClick={() => rollDie(s)}>
                d{s}
              </button>
            ))}
          </div>
          {history.length > 0 && (
            <div className="dice-history tabular">{history.join(' · ')}</div>
          )}
        </div>
      )}

      {tab === 'wheel' && (
        <div className="dice-stage">
          <div className="ai-power-prompts">
            {Object.entries(WHEEL_PRESETS).map(([name, val]) => (
              <button key={name} type="button" className="desk-3d-chip" onClick={() => setWheelInput(val)}>
                {name}
              </button>
            ))}
          </div>
          <input
            type="text"
            className="auto-url-input"
            value={wheelInput}
            onChange={(e) => setWheelInput(e.target.value)}
            placeholder="Comma-separated choices..."
          />
          <div className="wheel-disc" style={{ transform: `rotate(${wheelAngle}deg)` }}>
            <Sparkles size={26} strokeWidth={2} />
          </div>
          <button type="button" className="metal-btn primary" onClick={spinWheel} disabled={wheelSpinning}>
            {wheelSpinning ? 'Spinning...' : 'Spin Decision Wheel'}
          </button>
          {wheelWinner && (
            <div className="wheel-winner-pill">
              Winner: <strong>{wheelWinner}</strong>
            </div>
          )}
        </div>
      )}

      {tab === 'coin' && (
        <div className="dice-stage">
          <button
            type="button"
            className={`brass-coin ${coinFlipping ? 'flipping' : ''}`}
            onClick={flipCoin}
          >
            <span>{coinFlipping ? '...' : coinSide}</span>
          </button>
          <button type="button" className="metal-btn primary" onClick={flipCoin} disabled={coinFlipping}>
            Flip Brass Coin
          </button>
        </div>
      )}
    </div>
  );
}
