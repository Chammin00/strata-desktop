import { useState } from 'react';
import {
  Camera,
  Car,
  DollarSign,
  MapPin,
  Navigation,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

export interface ParkingPinData {
  lat: number;
  lng: number;
  note: string;
  savedAt: string;
}

export interface ExpenseEntry {
  id: string;
  merchant: string;
  amount: number;
  date: string;
  receiptPreview?: string;
}

interface ParkingExpenseModalProps {
  parkingPin: ParkingPinData | null;
  expenses: ExpenseEntry[];
  onSaveParking: (pin: ParkingPinData | null) => void;
  onAddExpense: (entry: ExpenseEntry) => void;
  onDeleteExpense: (id: string) => void;
  onOpenUrl: (url: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

export function ParkingExpenseModal({
  parkingPin,
  expenses,
  onSaveParking,
  onAddExpense,
  onDeleteExpense,
  onOpenUrl,
  onToast,
  onClose,
}: ParkingExpenseModalProps) {
  const [parkNote, setParkNote] = useState(parkingPin?.note ?? '');
  const [locating, setLocating] = useState(false);
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [receiptData, setReceiptData] = useState<string | undefined>(undefined);

  const dropPin = () => {
    if (!navigator.geolocation) {
      onToast('GPS unavailable on this device');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onSaveParking({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          note: parkNote.trim() || 'Parked here',
          savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        onToast('Parking spot GPS pin saved');
      },
      () => {
        setLocating(false);
        onToast('Location permission needed to save GPS parking pin');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setReceiptData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const totalSpent = expenses.reduce((sum, x) => sum + x.amount, 0);

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <MapPin size={14} strokeWidth={2.4} />
          <span>PARKING PIN & RECEIPT LOGGER</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      <div className="auto-scroll">
        {/* Parking Spot GPS Pin */}
        <section className="auto-card">
          <span className="auto-card-title">
            <Car size={13} strokeWidth={2.2} />
            <span>GPS PARKING SPOT PIN</span>
          </span>
          <div className="auto-url-row">
            <input
              type="text"
              className="auto-url-input"
              value={parkNote}
              onChange={(e) => setParkNote(e.target.value)}
              placeholder="Level 3B, Row C, near elevator..."
            />
            <button type="button" className="metal-btn primary" onClick={dropPin} disabled={locating}>
              <MapPin size={11} strokeWidth={2.2} />
              <span>{locating ? 'Locating...' : 'Drop Pin'}</span>
            </button>
          </div>
          {parkingPin && (
            <div className="parking-saved-box">
              <div>
                <strong>{parkingPin.note}</strong>
                <small className="tabular">
                  {parkingPin.lat}, {parkingPin.lng} · Saved {parkingPin.savedAt}
                </small>
              </div>
              <div className="auto-btn-row">
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() =>
                    onOpenUrl(`https://www.google.com/maps/dir/?api=1&destination=${parkingPin.lat},${parkingPin.lng}`)
                  }
                >
                  <Navigation size={11} strokeWidth={2.2} />
                  <span>Walk to Car</span>
                </button>
                <button type="button" className="metal-btn" onClick={() => onSaveParking(null)}>
                  Clear
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Expense & Receipt Logger */}
        <section className="auto-card">
          <div className="auto-card-top">
            <span className="auto-card-title">
              <DollarSign size={13} strokeWidth={2.2} />
              <span>QUICK EXPENSE & RECEIPT LOG</span>
            </span>
            <span className="auto-chip-date tabular">Total: ${totalSpent.toFixed(2)}</span>
          </div>
          <form
            className="expense-form"
            onSubmit={(e) => {
              e.preventDefault();
              const val = parseFloat(amount);
              if (!merchant.trim() || Number.isNaN(val) || val <= 0) return;
              onAddExpense({
                id: `exp-${Date.now()}`,
                merchant: merchant.trim(),
                amount: val,
                date: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
                receiptPreview: receiptData,
              });
              setMerchant('');
              setAmount('');
              setReceiptData(undefined);
              onToast(`Logged $${val.toFixed(2)} at ${merchant.trim()}`);
            }}
          >
            <input
              type="text"
              className="auto-url-input"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Merchant / Item"
            />
            <input
              type="number"
              step="0.01"
              className="auto-url-input exp-amt"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="$0.00"
            />
            <label className="metal-btn exp-cam-btn" title="Snap Receipt Photo">
              <Camera size={12} strokeWidth={2.2} />
              <input type="file" accept="image/*" capture="environment" hidden onChange={handleReceiptFile} />
            </label>
            <button type="submit" className="metal-btn primary">
              <Plus size={12} strokeWidth={2.2} />
            </button>
          </form>

          {expenses.length > 0 && (
            <div className="expense-list">
              {expenses.slice(0, 6).map((ex) => (
                <div key={ex.id} className="expense-row">
                  {ex.receiptPreview && (
                    <img src={ex.receiptPreview} alt="Receipt" className="expense-thumb" />
                  )}
                  <span className="expense-name">
                    {ex.merchant} <small>{ex.date}</small>
                  </span>
                  <span className="expense-val tabular">${ex.amount.toFixed(2)}</span>
                  <button
                    type="button"
                    className="notif-icon-btn danger"
                    onClick={() => onDeleteExpense(ex.id)}
                    aria-label="Delete expense"
                  >
                    <Trash2 size={11} strokeWidth={2.1} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
