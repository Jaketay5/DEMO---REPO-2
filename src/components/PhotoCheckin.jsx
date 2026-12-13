import { useState } from 'react';
import { Sheet, toast, confetti } from './ui.jsx';
import { compressImage, savePhoto } from '../lib/photos.js';
import { setState, uid } from '../lib/store.js';
import { weekKey, isoWeekNumber } from '../lib/date.js';
import { XP } from '../lib/gamify.js';
import { fanfare } from '../lib/feedback.js';
import { Camera } from 'lucide-react';

export default function PhotoCheckin({ onClose, lastBodyweight }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [bw, setBw] = useState(lastBodyweight || '');
  const [busy, setBusy] = useState(false);

  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await compressImage(file);
      const id = uid();
      await savePhoto(id, blob);
      setState((s) => ({
        ...s,
        photos: [...s.photos, { id, date: Date.now(), weekKey: weekKey(), bodyweight: bw === '' ? null : Number(bw) }],
      }));
      fanfare();
      confetti(60);
      toast(`Week ${isoWeekNumber()} logged. +${XP.photo} XP`, 'good');
      onClose();
    } catch (e) {
      toast('Could not save photo: ' + e.message, 'bad');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet onClose={onClose} title={`Week ${isoWeekNumber()} check-in`}>
      <p className="muted">Same spot, same light, same pose every week. Front relaxed, then flexed if you want. Photos stay on this phone.</p>
      <label className={'photo-drop' + (preview ? ' has' : '')}>
        {preview ? <img src={preview} alt="preview" /> : <span className="stack" style={{ alignItems: 'center' }}><Camera size={32} /><span className="label">Tap to take or choose a photo</span></span>}
        <input type="file" accept="image/*" onChange={pick} hidden />
      </label>
      <label className="field">
        <span className="label">Bodyweight / kg (optional)</span>
        <input inputMode="decimal" value={bw} onChange={(e) => setBw(e.target.value.replace(',', '.'))} placeholder="e.g. 72.4" />
      </label>
      <button className="btn primary block" disabled={!file || busy} onClick={save}>{busy ? 'Saving' : `Save check-in  +${XP.photo} XP`}</button>
    </Sheet>
  );
}
