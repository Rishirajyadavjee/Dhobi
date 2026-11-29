import { useEffect, useRef } from 'react';
import { ExternalLink, Navigation, Clock, MapPin } from 'lucide-react';

interface Coordinates {
  lat: number;
  lng: number;
}

interface CandidateDhobiPin {
  id: string;
  name: string;
  coords: Coordinates;
  distance_km: number;
  is_current?: boolean;
}

interface LiveDeliveryMapProps {
  pickupCoords: Coordinates;
  pickupAddress?: string;
  deliveryCoords?: Coordinates | null;
  deliveryAddress?: string;
  dhobiCoords?: Coordinates | null;
  dhobiName?: string;
  distanceKm?: number | null;
  pickupToDropKm?: number | null;
  etaMins?: number | null;
  candidateDhobis?: CandidateDhobiPin[];
  heightClass?: string;
}

export default function LiveDeliveryMap({
  pickupCoords,
  pickupAddress,
  deliveryCoords,
  deliveryAddress,
  dhobiCoords,
  dhobiName,
  distanceKm,
  pickupToDropKm,
  etaMins,
  candidateDhobis,
  heightClass = 'h-64'
}: LiveDeliveryMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (!mapContainerRef.current || !window.L) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const L = window.L;
    const map = L.map(mapContainerRef.current, {
      center: [pickupCoords.lat, pickupCoords.lng],
      zoom: 13
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    const boundsPoints: [number, number][] = [[pickupCoords.lat, pickupCoords.lng]];

    // 1. Customer Pickup Marker
    const pickupIcon = L.divIcon({
      className: 'pickup-pin',
      html: `<div style="background:#0f172a;color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);white-space:nowrap;">🏠 Pickup</div>`,
      iconSize: [70, 26],
      iconAnchor: [35, 13]
    });
    L.marker([pickupCoords.lat, pickupCoords.lng], { icon: pickupIcon })
      .addTo(map)
      .bindPopup(`<b>Customer Pickup</b><br/>${pickupAddress || 'Pickup location'}`);

    // 2. Customer Delivery/Drop Marker (if distinct or provided)
    if (deliveryCoords) {
      boundsPoints.push([deliveryCoords.lat, deliveryCoords.lng]);
      const dropIcon = L.divIcon({
        className: 'drop-pin',
        html: `<div style="background:#059669;color:#fff;padding:4px 8px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);white-space:nowrap;">📦 Drop</div>`,
        iconSize: [64, 26],
        iconAnchor: [32, 13]
      });
      L.marker([deliveryCoords.lat, deliveryCoords.lng], { icon: dropIcon })
        .addTo(map)
        .bindPopup(`<b>Delivery Drop</b><br/>${deliveryAddress || 'Drop location'}`);

      // Draw dashed line between Pickup & Drop
      L.polyline(
        [
          [pickupCoords.lat, pickupCoords.lng],
          [deliveryCoords.lat, deliveryCoords.lng]
        ],
        { color: '#059669', weight: 3, dashArray: '6, 6', opacity: 0.75 }
      ).addTo(map);
    }

    // 3. Assigned Dhobi Marker + Active Route Line
    if (dhobiCoords) {
      boundsPoints.push([dhobiCoords.lat, dhobiCoords.lng]);
      const dhobiIcon = L.divIcon({
        className: 'dhobi-pin',
        html: `<div style="background:#d97706;color:#fff;padding:4px 9px;border-radius:9999px;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 4px 10px rgba(217,119,6,0.45);white-space:nowrap;">🛵 ${dhobiName || 'Dhobi'}</div>`,
        iconSize: [110, 28],
        iconAnchor: [55, 14]
      });
      L.marker([dhobiCoords.lat, dhobiCoords.lng], { icon: dhobiIcon })
        .addTo(map)
        .bindPopup(`<b>Assigned Dhobi: ${dhobiName || 'Partner'}</b><br/>${distanceKm != null ? `${distanceKm} km away` : ''}`);

      // Draw solid Zomato-style route line from Dhobi to Pickup
      L.polyline(
        [
          [dhobiCoords.lat, dhobiCoords.lng],
          [pickupCoords.lat, pickupCoords.lng]
        ],
        { color: '#d97706', weight: 4, opacity: 0.9 }
      ).addTo(map);
    }

    // 4. Candidate Dhobis (for Admin dispatch view)
    if (candidateDhobis && candidateDhobis.length > 0) {
      candidateDhobis.forEach((cand) => {
        boundsPoints.push([cand.coords.lat, cand.coords.lng]);
        const candIcon = L.divIcon({
          className: 'cand-pin',
          html: `<div style="background:${cand.is_current ? '#d97706' : '#475569'};color:#fff;padding:3px 7px;border-radius:9999px;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">🛵 ${cand.name.split(' ')[0]} (${cand.distance_km} km)</div>`,
          iconSize: [110, 24],
          iconAnchor: [55, 12]
        });
        L.marker([cand.coords.lat, cand.coords.lng], { icon: candIcon })
          .addTo(map)
          .bindPopup(`<b>${cand.name}</b><br/>Distance: ${cand.distance_km} km`);
      });
    }

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 15 });
    }

    mapInstanceRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [
    pickupCoords.lat,
    pickupCoords.lng,
    deliveryCoords?.lat,
    deliveryCoords?.lng,
    dhobiCoords?.lat,
    dhobiCoords?.lng,
    candidateDhobis?.length
  ]);

  // Build Google Maps Turn-by-Turn Directions URL
  const googleDirectionsUrl = dhobiCoords
    ? `https://www.google.com/maps/dir/?api=1&origin=${dhobiCoords.lat},${dhobiCoords.lng}&destination=${pickupCoords.lat},${pickupCoords.lng}${
        deliveryCoords ? `&waypoints=${deliveryCoords.lat},${deliveryCoords.lng}` : ''
      }&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&origin=${pickupCoords.lat},${pickupCoords.lng}&destination=${
        deliveryCoords ? `${deliveryCoords.lat},${deliveryCoords.lng}` : `${pickupCoords.lat},${pickupCoords.lng}`
      }&travelmode=driving`;

  return (
    <div className="space-y-3">
      {/* Zomato-style Live Distance & ETA Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        {distanceKm != null && (
          <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2">
            <Navigation className="w-4 h-4 text-amber-700 shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-amber-700 block">Partner Distance</span>
              <span className="font-bold text-amber-950">{distanceKm} km away</span>
            </div>
          </div>
        )}

        {etaMins != null && (
          <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-emerald-700 block">Est. Arrival</span>
              <span className="font-bold text-emerald-950">~{etaMins} mins</span>
            </div>
          </div>
        )}

        {pickupToDropKm != null && (
          <div className="p-2.5 rounded-2xl bg-stone-100 border border-stone-200 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-stone-700 shrink-0" />
            <div>
              <span className="text-[10px] uppercase font-bold text-stone-500 block">Pickup ➔ Drop</span>
              <span className="font-bold text-slate-900">{pickupToDropKm} km</span>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Map */}
      <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-stone-300 shadow-sm relative z-0`}>
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Google Maps Navigation Link */}
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-stone-500">
          {dhobiCoords ? 'Showing live route from Dhobi to Pickup & Drop' : 'Showing customer Pickup & Drop route'}
        </span>
        <a
          href={googleDirectionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold transition shadow-xs"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="w-3 h-3 text-amber-400" />
        </a>
      </div>
    </div>
  );
}
