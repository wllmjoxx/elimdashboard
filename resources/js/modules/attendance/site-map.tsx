import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

type Props = {
    latitude: number;
    longitude: number;
    radius: number;
    onChange: (latitude: number, longitude: number) => void;
};

/** Jakarta, used when a new site has no point yet. */
const FALLBACK: [number, number] = [-6.2, 106.816666];

const pin = L.divIcon({
    className: '',
    html: '<div style="width:22px;height:22px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#e4572e;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
    iconSize: [22, 22],
    iconAnchor: [11, 22],
});

/**
 * Pick the church's point on an OpenStreetMap map: click anywhere or drag the
 * pin. The circle shows the check-in radius.
 */
export function SiteMap({ latitude, longitude, radius, onChange }: Props) {
    const element = useRef<HTMLDivElement>(null);
    const map = useRef<L.Map | null>(null);
    const marker = useRef<L.Marker | null>(null);
    const circle = useRef<L.Circle | null>(null);
    const change = useRef(onChange);
    change.current = onChange;

    const hasPoint = latitude !== 0 || longitude !== 0;
    const point: [number, number] = hasPoint ? [latitude, longitude] : FALLBACK;

    useEffect(() => {
        if (!element.current || map.current) {
            return;
        }

        const instance = L.map(element.current).setView(
            point,
            hasPoint ? 18 : 12,
        );
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap',
        }).addTo(instance);

        marker.current = L.marker(point, { draggable: true, icon: pin }).addTo(
            instance,
        );
        circle.current = L.circle(point, {
            radius,
            color: '#e4572e',
            weight: 1,
            fillOpacity: 0.15,
        }).addTo(instance);

        const move = (at: L.LatLng) =>
            change.current(
                Number(at.lat.toFixed(7)),
                Number(at.lng.toFixed(7)),
            );
        marker.current.on('dragend', () => move(marker.current!.getLatLng()));
        instance.on('click', (e: L.LeafletMouseEvent) => move(e.latlng));
        map.current = instance;

        return () => {
            instance.remove();
            map.current = null;
        };
        // The map is created once; later changes move the pin below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!map.current || !hasPoint) {
            return;
        }

        const at = L.latLng(latitude, longitude);
        marker.current?.setLatLng(at);
        circle.current?.setLatLng(at);

        if (!map.current.getBounds().contains(at)) {
            map.current.setView(at, 18);
        }
    }, [latitude, longitude, hasPoint]);

    useEffect(() => {
        circle.current?.setRadius(radius);
    }, [radius]);

    return (
        <div className="grid gap-1">
            <div
                ref={element}
                className="z-0 h-80 w-full overflow-hidden rounded-lg border lg:h-[30rem]"
            />
            <p className="text-xs text-muted-foreground">
                Klik peta atau geser pin ke titik gereja. Lingkaran = radius
                absen.
            </p>
        </div>
    );
}
