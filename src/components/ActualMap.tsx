import { useEffect, useState, useRef } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Compass, AlertCircle, Info } from 'lucide-react';

// Retrieve the API key from environment variables
const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  '';

const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY' && API_KEY.trim() !== '';

export interface MapMarker {
  id: string;
  position: { lat: number; lng: number };
  title: string;
  type: 'driver' | 'merchant' | 'customer' | 'general';
}

interface ActualMapProps {
  center?: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  route?: {
    origin: { lat: number; lng: number };
    destination: { lat: number; lng: number };
  };
  height?: string;
  className?: string;
}

// Sub-component to compute and display route polylines
function RouteDisplay({ origin, destination }: { origin: { lat: number; lng: number }; destination: { lat: number; lng: number } }) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!routesLib || !map || !origin || !destination) return;

    // Clear previous polylines
    polylinesRef.current.forEach(p => p.setMap(null));
    polylinesRef.current = [];

    const originLatLng = { lat: Number(origin.lat), lng: Number(origin.lng) };
    const destinationLatLng = { lat: Number(destination.lat), lng: Number(destination.lng) };

    routesLib.Route.computeRoutes({
      origin: originLatLng,
      destination: destinationLatLng,
      travelMode: 'DRIVING',
      fields: ['path', 'viewport'],
    })
      .then(({ routes }) => {
        if (routes?.[0] && map) {
          const newPolylines = routes[0].createPolylines();
          newPolylines.forEach(p => {
            p.setOptions({
              strokeColor: '#10B981', // emerald-500
              strokeOpacity: 0.8,
              strokeWeight: 4,
            });
            p.setMap(map);
          });
          polylinesRef.current = newPolylines;

          if (routes[0].viewport) {
            map.fitBounds(routes[0].viewport);
          }
        }
      })
      .catch((err) => {
        console.error('[Google Maps] Error computing routes:', err);
      });

    return () => {
      polylinesRef.current.forEach(p => p.setMap(null));
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

// Sub-component to fit map bounds to all visible markers
function FitBounds({ markers }: { markers: MapMarker[] }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !markers || markers.length === 0) return;

    const bounds = new google.maps.LatLngBounds();
    markers.forEach(m => {
      bounds.extend({ lat: Number(m.position.lat), lng: Number(m.position.lng) });
    });

    // If only one marker, center on it, otherwise fit bounds
    if (markers.length === 1) {
      map.setCenter(markers[0].position);
      map.setZoom(14);
    } else {
      map.fitBounds(bounds, { top: 50, right: 50, bottom: 50, left: 50 });
    }
  }, [map, markers]);

  return null;
}

export default function ActualMap({
  center = { lat: -17.9300, lng: 25.8410 }, // default Victoria Falls Kingdom Hotel
  zoom = 13,
  markers = [],
  route,
  height = '350px',
  className = '',
}: ActualMapProps) {

  if (!hasValidKey) {
    return (
      <div 
        id="maps-setup-guide" 
        className={`bg-[#06110c] border border-dashed border-emerald-900/40 rounded-2xl flex flex-col items-center justify-center p-6 text-center text-slate-300 relative overflow-hidden ${className}`}
        style={{ height }}
      >
        <div className="absolute inset-0 bg-emerald-950/5 pointer-events-none" />
        
        <div className="bg-[#122e20]/60 p-3 rounded-full border border-emerald-500/20 mb-3.5 shadow-sm text-emerald-400">
          <Navigation className="w-6 h-6 animate-pulse" />
        </div>

        <h3 className="text-white font-bold font-display text-sm mb-1.5 flex items-center gap-1.5">
          Interactive Google Map
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed mb-4">
          Enable real-time pathfinding, driver GPS simulation routes, and visual drop-off pinning with Google Maps Platform.
        </p>

        <div className="bg-[#0b1c14] border border-emerald-950 rounded-xl p-3 text-left w-full max-w-sm text-[11px] space-y-2.5 font-sans">
          <p className="font-bold text-emerald-400 flex items-center gap-1">
            <Info className="w-3.5 h-3.5" /> Setup API Key in AI Studio:
          </p>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
            <li>
              <a 
                href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-emerald-400 underline hover:text-emerald-300 font-semibold"
              >
                Get a Maps API Key
              </a>
            </li>
            <li>
              Open <strong>Settings</strong> (⚙️ gear icon, top-right)
            </li>
            <li>
              Under <strong>Secrets</strong>, add <code>GOOGLE_MAPS_PLATFORM_KEY</code>
            </li>
            <li>
              Paste your key and press <strong>Enter</strong>
            </li>
          </ol>
        </div>
      </div>
    );
  }

  // Helper colors for pins
  const getPinProps = (type: MapMarker['type']) => {
    switch (type) {
      case 'driver':
        return { background: '#10B981', borderColor: '#064E3B', glyphColor: '#FFFFFF' }; // emerald
      case 'merchant':
        return { background: '#F59E0B', borderColor: '#78350F', glyphColor: '#FFFFFF' }; // amber
      case 'customer':
        return { background: '#EF4444', borderColor: '#7F1D1D', glyphColor: '#FFFFFF' }; // red
      default:
        return { background: '#3B82F6', borderColor: '#1E3A8A', glyphColor: '#FFFFFF' }; // blue
    }
  };

  return (
    <div className={`rounded-2xl overflow-hidden border border-emerald-900/30 shadow-md ${className}`} style={{ height }}>
      <APIProvider apiKey={API_KEY} version="weekly">
        <Map
          defaultCenter={center}
          defaultZoom={zoom}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          gestureHandling="cooperative"
          disableDefaultUI={false}
        >
          {markers.map((m) => {
            const pinProps = getPinProps(m.type);
            return (
              <AdvancedMarker 
                key={m.id} 
                position={{ lat: Number(m.position.lat), lng: Number(m.position.lng) }} 
                title={m.title}
              >
                <Pin 
                  background={pinProps.background} 
                  borderColor={pinProps.borderColor} 
                  glyphColor={pinProps.glyphColor}
                />
              </AdvancedMarker>
            );
          })}

          {route && (
            <RouteDisplay origin={route.origin} destination={route.destination} />
          )}

          {markers.length > 1 && (
            <FitBounds markers={markers} />
          )}
        </Map>
      </APIProvider>
    </div>
  );
}
