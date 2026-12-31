import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api/client';
import MonitorReadings from '../components/sensors/MonitorReadings';
import Sensors from './Sensors';

// /monitor, inside Saildash: the readings in four groups, at a short address. It shows your boat, or the one
// heard from most recently if you have several. Reading stays owner only.
async function findBoat() {
  const { data: boats } = await api.get('/boats');
  if (boats.length < 2) return boats[0]?.id ?? null;
  const heard = await Promise.all(boats.map(b => api.get(`/boats/${b.id}/sensors/latest`)
    .then(res => Date.parse(res.data.reading?.taken_at) || 0)
    .catch(() => 0)));
  return boats[heard.indexOf(Math.max(...heard))].id;
}

export default function Monitor() {
  const { t } = useTranslation();
  const [boatId, setBoatId] = useState(undefined); // undefined = loading, null = no boat
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    findBoat().then(setBoatId).catch(() => setFailed(true));
  }, []);

  if (failed) return <p role="alert" className="max-w-3xl mx-auto text-ink">{t('monitor.failed')}</p>;
  if (boatId === undefined) return <p className="max-w-3xl mx-auto text-ink-muted">{t('sensors.loading')}</p>;
  if (boatId === null) {
    return (
      <p className="max-w-3xl mx-auto text-ink">
        {t('monitor.noBoat')} <Link to="/boats/new" className="text-magenta hover:underline">{t('dashboard.addFirst')}</Link>
      </p>
    );
  }
  return <Sensors boatId={boatId} layout={MonitorReadings} showEmpty />;
}
