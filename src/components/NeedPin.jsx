import { CircleMarker, Popup } from 'react-leaflet';
import { Link } from 'react-router-dom';

// A circle on the map, coloured by urgency. `offset` nudges pins so needs from
// the same organisation do not sit exactly on top of each other.
export default function NeedPin({ need, offset = 0 }) {
  const position = [need.org.lat + offset * 0.0012, need.org.lng + offset * 0.0012];
  const color = need.urgency.level.hex;

  return (
    <CircleMarker
      center={position}
      radius={need.is_sos ? 12 : 9}
      pathOptions={{ color: '#1e293b', weight: 1, fillColor: color, fillOpacity: 0.9 }}
    >
      <Popup>
        <strong>{need.title}</strong>
        <br />
        {need.org.name}
        <br />
        {need.urgency.reasonText}
        <br />
        <Link to={`/needs/${need.id}`}>Open need →</Link>
      </Popup>
    </CircleMarker>
  );
}
