import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { OSM, SJOKART } from '../passage/tiles';

function Follow({ center }) {
  const map = useMap();
  useEffect(() => { map.panTo(center); }, [center[0], center[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Where the boat last said it was, on the same chart as the passage planner.
export default function BoatMap({ latitude, longitude }) {
  const center = [latitude, longitude];
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom={false} className="ps-map h-64 w-full rounded-lg border border-line z-0">
      <TileLayer url={OSM} attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <TileLayer url={SJOKART} attribution='© <a href="https://www.kartverket.no">Kartverket</a>' opacity={0.9} />
      <CircleMarker center={center} radius={8} interactive={false} className="fill-magenta stroke-surface" pathOptions={{ weight: 3, fillOpacity: 1 }} />
      <Follow center={center} />
    </MapContainer>
  );
}
