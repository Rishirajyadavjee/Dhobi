import { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, Search, ExternalLink, RefreshCw } from 'lucide-react';

interface Coordinates {
  lat: number;
  lng: number;
}

interface MapLocationPickerProps {
  label: string;
  address: string;
  coordinates: Coordinates | null;
  onLocationChange: (address: string, coords: Coordinates) => void;
  defaultCenter?: Coordinates;
  heightClass?: string;
}

declare global {
  interface Window {
    L: any;
  }
}

const DEFAULT_MUMBAI: Coordinates = { lat: 19.0760, lng: 72.8777 };

export default function MapLocationPicker({
  label,
  address,
  coordinates,
  onLocationChange,
  defaultCenter = DEFAULT_MUMBAI,
  heightClass = 'h-48'
}: MapLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  const activeCoords = coordinates || defaultCenter;

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || !window.L) return;

    // Avoid re-initializing if already created
    if (mapInstanceRef.current) return;

    const L = window.L;
    const map = L.map(mapContainerRef.current, {
      center: [activeCoords.lat, activeCoords.lng],
      zoom: 13,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    const customIcon = L.divIcon({
      className: 'custom-pin-icon',
      html: `<div style="background:#0f172a;color:#fff;width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.35);"><div style="width:10px;height:10px;background:#fbbf24;border-radius:50%;transform:rotate(45deg);"></div></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32]
    });

    const marker = L.marker([activeCoords.lat, activeCoords.lng], {
      draggable: true,
      icon: customIcon
    }).addTo(map);

    // Handle drag end
    marker.on('dragend', async () => {
      const pos = marker.getLatLng();
      const rounded = {
        lat: Number(pos.lat.toFixed(5)),
        lng: Number(pos.lng.toFixed(5))
      };
      await reverseGeocodeAndNotify(rounded);
    });

    // Handle map click
    map.on('click', async (e: any) => {
      const pos = e.latlng;
      marker.setLatLng(pos);
      const rounded = {
        lat: Number(pos.lat.toFixed(5)),
        lng: Number(pos.lng.toFixed(5))
      };
      await reverseGeocodeAndNotify(rounded);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    // Fix tile rendering inside modals
    setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Sync external coordinate updates to map marker
  useEffect(() => {
    if (mapInstanceRef.current && markerRef.current && coordinates) {
      markerRef.current.setLatLng([coordinates.lat, coordinates.lng]);
      mapInstanceRef.current.panTo([coordinates.lat, coordinates.lng]);
    }
  }, [coordinates?.lat, coordinates?.lng]);

  const reverseGeocodeAndNotify = async (coords: Coordinates) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}`
      );
      const data = await res.json();
      const resolvedAddress = data?.display_name || address || `${coords.lat}, ${coords.lng}`;
      onLocationChange(resolvedAddress, coords);
    } catch {
      onLocationChange(address || `${coords.lat}, ${coords.lng}`, coords);
    }
  };

  const handleSearchAddress = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    try {
      setSearching(true);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = await res.json();
      if (results && results.length > 0) {
        const hit = results[0];
        const coords: Coordinates = {
          lat: Number(parseFloat(hit.lat).toFixed(5)),
          lng: Number(parseFloat(hit.lon).toFixed(5))
        };
        if (mapInstanceRef.current && markerRef.current) {
          markerRef.current.setLatLng([coords.lat, coords.lng]);
          mapInstanceRef.current.setView([coords.lat, coords.lng], 15);
        }
        onLocationChange(hit.display_name || q, coords);
      }
    } catch (err) {
      console.error('Geocoding search error:', err);
    } finally {
      setSearching(false);
    }
  };

  const handleUseCurrentGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords: Coordinates = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5))
        };
        if (mapInstanceRef.current && markerRef.current) {
          markerRef.current.setLatLng([coords.lat, coords.lng]);
          mapInstanceRef.current.setView([coords.lat, coords.lng], 16);
        }
        await reverseGeocodeAndNotify(coords);
        setLocating(false);
      },
      (err) => {
        console.error('GPS error:', err);
        alert('Unable to retrieve GPS location. Please allow location permission or click on the map.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const googleMapsLink = `https://www.google.com/maps/search/?api=1&query=${activeCoords.lat},${activeCoords.lng}`;

  return (
    <div className="space-y-2.5 p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-amber-600" />
          <span>{label}</span>
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentGPS}
            disabled={locating}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition disabled:opacity-50"
          >
            {locating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3 text-amber-400" />}
            <span>{locating ? 'Locating...' : 'Use Live GPS'}</span>
          </button>

          <a
            href={googleMapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 text-[11px] font-semibold transition"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearchAddress();
              }
            }}
            placeholder="Search area, street, or landmark (e.g. Bandra West)..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-stone-300 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={handleSearchAddress}
          disabled={searching}
          className="px-3 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold transition"
        >
          {searching ? '...' : 'Find'}
        </button>
      </div>

      {/* Interactive Map Container */}
      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-stone-300 relative z-0`}>
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {/* Address Textarea + Coordinates readout */}
      <div className="space-y-1">
        <input
          type="text"
          required
          value={address}
          onChange={(e) => onLocationChange(e.target.value, activeCoords)}
          placeholder="Or type exact flat / building / street address..."
          className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-slate-900"
        />
        <div className="flex items-center justify-between text-[10px] text-stone-500 px-1">
          <span>Click or drag the map pin to fine-tune exact doorstep location</span>
          <span className="font-mono font-semibold text-stone-600">
            {activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)}
          </span>
        </div>
      </div>
    </div>
  );
}
