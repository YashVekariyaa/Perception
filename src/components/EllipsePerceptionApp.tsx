import React, { useState, useRef, useEffect } from 'react';
import { Save, RotateCcw, Database, X, MapPin, Clock, TrendingUp, Users, Map } from 'lucide-react';

// Type definitions
interface GPSPosition {
    lat: string;
    lon: string;
}

interface EllipseDimensions {
    major: number;
    minor: number;
}

interface EllipseConfiguration {
    id: number;
    timestamp: string;
    gps: GPSPosition | null;
    bottomUp: EllipseDimensions;
    topDown: EllipseDimensions;
    balance: number;
    eccentricities: {
        bottomUp: number;
        topDown: number;
    };
}

const EllipsePerceptionApp: React.FC = () => {
    const [bottomUpMajor, setBottomUpMajor] = useState<number>(200);
    const [bottomUpMinor, setBottomUpMinor] = useState<number>(100);
    const [topDownMajor, setTopDownMajor] = useState<number>(200);
    const [topDownMinor, setTopDownMinor] = useState<number>(100);
    const [showAdmin, setShowAdmin] = useState<boolean>(false);
    const [showLocationAnalysis, setShowLocationAnalysis] = useState<boolean>(false);
    const [configurations, setConfigurations] = useState<EllipseConfiguration[]>([]);
    const [gpsPosition, setGpsPosition] = useState<GPSPosition | null>(null);
    const [isDragging, setIsDragging] = useState<'bottomUp' | 'topDown' | null>(null);

    const svgRef = useRef<SVGSVGElement>(null);
    const canvasWidth = 600;
    const canvasHeight = 500;
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;

    useEffect(() => {
        // Fullscreen für iPhone
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', '#000000');

        // iOS Fullscreen
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) {
            viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
        }
    }, []);

    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setGpsPosition({
                        lat: position.coords.latitude.toFixed(6),
                        lon: position.coords.longitude.toFixed(6)
                    });
                },
                (error) => console.log('GPS nicht verfügbar:', error)
            );
        }
    }, []);

    useEffect(() => {
        const saved = localStorage.getItem('ellipseConfigurations');
        if (saved) {
            setConfigurations(JSON.parse(saved));
        }
    }, []);

    const calculateEccentricity = (major: number, minor: number): number => {
        if (major <= minor) return 0;
        return Math.sqrt(1 - Math.pow(minor / major, 2));
    };

    // Berechne GPS-Distanz in km
    const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    // Finde Messungen am gleichen Ort (innerhalb 1km Radius)
    const getLocationGroup = (): EllipseConfiguration[] => {
        if (!gpsPosition) return [];

        return configurations.filter(config => {
            if (!config.gps) return false;
            const distance = calculateDistance(
                parseFloat(gpsPosition.lat), parseFloat(gpsPosition.lon),
                parseFloat(config.gps.lat), parseFloat(config.gps.lon)
            );
            return distance < 1; // 1km Radius
        });
    };

    const balance = (bottomUpMajor / bottomUpMinor) / (topDownMajor / topDownMinor);
    const eccBU = calculateEccentricity(bottomUpMajor, bottomUpMinor);
    const eccTD = calculateEccentricity(topDownMajor, topDownMinor);

    const getGradientColor = (value: number, type: 'bottomUp' | 'topDown'): string => {
        if (type === 'bottomUp') {
            const hue = 45 + (value / 350) * 30; // Gelb zu Orange
            return `hsl(${hue}, 100%, 60%)`;
        } else {
            const hue = 120 + (value / 350) * 60; // Grün zu Cyan
            return `hsl(${hue}, 80%, 55%)`;
        }
    };

    const handlePointerDown = (e: React.MouseEvent | React.TouchEvent, ellipse: 'bottomUp' | 'topDown') => {
        e.preventDefault();
        setIsDragging(ellipse);
    };

    const handlePointerMove = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDragging || !svgRef.current) return;

        const rect = svgRef.current.getBoundingClientRect();
        const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        const dx = Math.abs(x - centerX);
        const dy = Math.abs(y - centerY);

        if (isDragging === 'bottomUp') {
            const newMajor = Math.max(50, Math.min(350, dx));
            const newMinor = Math.max(50, Math.min(250, dy));
            setBottomUpMajor(newMajor);
            setBottomUpMinor(newMinor);

            const coupling = 350 - (newMajor - 50);
            setTopDownMajor(Math.max(50, Math.min(350, coupling)));
            const ratio = newMinor / 100;
            setTopDownMinor(Math.max(50, Math.min(250, 100 / ratio)));
        } else if (isDragging === 'topDown') {
            const newMajor = Math.max(50, Math.min(350, dy));
            const newMinor = Math.max(50, Math.min(250, dx));
            setTopDownMajor(newMajor);
            setTopDownMinor(newMinor);

            const coupling = 350 - (newMajor - 50);
            setBottomUpMajor(Math.max(50, Math.min(350, coupling)));
            const ratio = newMinor / 100;
            setBottomUpMinor(Math.max(50, Math.min(250, 100 / ratio)));
        }
    };

    const handlePointerUp = () => {
        setIsDragging(null);
    };

    const saveConfiguration = () => {
        const config: EllipseConfiguration = {
            id: Date.now(),
            timestamp: new Date().toISOString(),
            gps: gpsPosition,
            bottomUp: { major: bottomUpMajor, minor: bottomUpMinor },
            topDown: { major: topDownMajor, minor: topDownMinor },
            balance: balance,
            eccentricities: { bottomUp: eccBU, topDown: eccTD }
        };

        const newConfigs = [...configurations, config];
        setConfigurations(newConfigs);
        localStorage.setItem('ellipseConfigurations', JSON.stringify(newConfigs));

        // Zeige Location Analysis nach Speicherung
        setShowLocationAnalysis(true);
    };

    const resetConfiguration = () => {
        setBottomUpMajor(200);
        setBottomUpMinor(100);
        setTopDownMajor(200);
        setTopDownMinor(100);
    };

    const deleteConfiguration = (id: number) => {
        const newConfigs = configurations.filter(c => c.id !== id);
        setConfigurations(newConfigs);
        localStorage.setItem('ellipseConfigurations', JSON.stringify(newConfigs));
    };

    const clearAllData = () => {
        if (window.confirm('Alle gespeicherten Daten löschen?')) {
            setConfigurations([]);
            localStorage.removeItem('ellipseConfigurations');
        }
    };

    const getBalanceColor = (bal: number): string => {
        if (bal > 2.5) return '#ff6b6b';
        if (bal < 0.4) return '#ff6b6b';
        if (Math.abs(1 - bal) < 0.2) return '#6bcb77';
        return '#ffd93d';
    };

    // Location Analysis Visualization
    const LocationAnalysis: React.FC = () => {
        const locationGroup = getLocationGroup();

        if (locationGroup.length === 0) {
            return (
                <div className="text-center py-12">
                    <Users size={48} className="mx-auto mb-4 opacity-50" />
                    <p className="text-white/60">Keine anderen Messungen an diesem Standort</p>
                </div>
            );
        }

        // Berechne Durchschnittswerte
        const avgBalance = locationGroup.reduce((sum, c) => sum + c.balance, 0) / locationGroup.length;
        const avgBottomUpMajor = locationGroup.reduce((sum, c) => sum + c.bottomUp.major, 0) / locationGroup.length;
        const avgTopDownMajor = locationGroup.reduce((sum, c) => sum + c.topDown.major, 0) / locationGroup.length;

        // Gruppiere nach Balance-Typen
        const topDownDominant = locationGroup.filter(c => c.balance > 1.5).length;
        const balanced = locationGroup.filter(c => Math.abs(1 - c.balance) < 0.5).length;
        const bottomUpDominant = locationGroup.filter(c => c.balance < 0.67).length;

        return (
            <div className="space-y-6">
                <div className="bg-gradient-to-r from-purple-600/30 to-blue-600/30 rounded-2xl p-6 border border-white/20">
                    <div className="flex items-center gap-3 mb-4">
                        <Map size={32} className="text-blue-400" />
                        <div>
                            <h3 className="text-xl font-bold">Standortanalyse</h3>
                            <p className="text-sm text-white/70">
                                {locationGroup.length} Messung{locationGroup.length !== 1 ? 'en' : ''} in diesem Bereich
                            </p>
                        </div>
                    </div>

                    {/* Visuelle Durchschnitts-Ellipsen */}
                    <div className="relative bg-black/40 rounded-xl" style={{ height: '300px' }}>
                        <svg width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
                            {/* Alle Messungen als Overlay */}
                            {locationGroup.map((config, idx) => (
                                <g key={idx} opacity="0.15">
                                    <ellipse
                                        cx="200" cy="150"
                                        rx={config.bottomUp.major * 0.5}
                                        ry={config.bottomUp.minor * 0.5}
                                        fill="none"
                                        stroke="#ffd93d"
                                        strokeWidth="1"
                                    />
                                    <ellipse
                                        cx="200" cy="150"
                                        rx={config.topDown.minor * 0.5}
                                        ry={config.topDown.major * 0.5}
                                        fill="none"
                                        stroke="#6bcb77"
                                        strokeWidth="1"
                                    />
                                </g>
                            ))}

                            {/* Durchschnitts-Ellipsen */}
                            <ellipse
                                cx="200" cy="150"
                                rx={avgBottomUpMajor * 0.5}
                                ry={(locationGroup.reduce((sum, c) => sum + c.bottomUp.minor, 0) / locationGroup.length) * 0.5}
                                fill="none"
                                stroke="#ffd93d"
                                strokeWidth="3"
                                opacity="0.9"
                            />
                            <ellipse
                                cx="200" cy="150"
                                rx={(locationGroup.reduce((sum, c) => sum + c.topDown.minor, 0) / locationGroup.length) * 0.5}
                                ry={avgTopDownMajor * 0.5}
                                fill="none"
                                stroke="#6bcb77"
                                strokeWidth="3"
                                opacity="0.9"
                            />

                            <text x="200" y="290" textAnchor="middle" fill="white" fontSize="12" opacity="0.7">
                                Durchschnittliches Wahrnehmungsmuster
                            </text>
                        </svg>
                    </div>

                    {/* Statistiken */}
                    <div className="grid grid-cols-3 gap-4 mt-6">
                        <div className="bg-red-500/20 rounded-xl p-4 text-center border border-red-500/30">
                            <div className="text-3xl font-bold text-red-400">{topDownDominant}</div>
                            <div className="text-xs mt-1 text-white/70">Top-Down</div>
                        </div>
                        <div className="bg-green-500/20 rounded-xl p-4 text-center border border-green-500/30">
                            <div className="text-3xl font-bold text-green-400">{balanced}</div>
                            <div className="text-xs mt-1 text-white/70">Balanciert</div>
                        </div>
                        <div className="bg-yellow-500/20 rounded-xl p-4 text-center border border-yellow-500/30">
                            <div className="text-3xl font-bold text-yellow-400">{bottomUpDominant}</div>
                            <div className="text-xs mt-1 text-white/70">Bottom-Up</div>
                        </div>
                    </div>

                    <div className="mt-6 bg-black/40 rounded-xl p-4">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm">Durchschnittliche Balance:</span>
                            <span className="font-bold text-lg">{avgBalance.toFixed(2)}</span>
                        </div>
                        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                            <div
                                className="h-full transition-all duration-500"
                                style={{
                                    width: `${Math.min(100, (avgBalance / 3) * 100)}%`,
                                    background: `linear-gradient(90deg, ${getBalanceColor(avgBalance)}, ${getBalanceColor(avgBalance)}88)`
                                }}
                            />
                        </div>
                    </div>

                    {/* Interpretation */}
                    <div className="mt-6 bg-blue-500/10 border border-blue-500/30 rounded-xl p-4">
                        <h4 className="font-semibold mb-2 text-blue-300">📊 Standort-Interpretation</h4>
                        <p className="text-sm text-white/80">
                            {avgBalance > 1.5 ?
                                `An diesem Standort dominiert konzeptuelles Denken. ${topDownDominant} von ${locationGroup.length} Personen zeigen Top-Down Verarbeitung. Dies könnte auf eine Umgebung mit hoher kognitiver Anforderung hindeuten.` :
                                avgBalance < 0.67 ?
                                    `Dieser Standort zeigt verstärkte sensorische Verarbeitung. ${bottomUpDominant} von ${locationGroup.length} Personen bevorzugen Bottom-Up Prozesse. Möglicherweise eine reizintensive Umgebung.` :
                                    `Ausgeglichenes Verarbeitungsmuster am Standort. ${balanced} von ${locationGroup.length} Personen zeigen balancierte kognitive Verarbeitung. Harmonische Umgebungsbedingungen.`
                            }
                        </p>
                    </div>

                    {/* Emotionale Schutzbarriere & Energie-Level */}
                    <div className="mt-6 bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-xl p-5">
                        <h4 className="font-semibold mb-3 text-purple-300 flex items-center gap-2">
                            🛡️ Emotionale Schutzbarriere & Energie-Bedarf
                        </h4>

                        <div className="space-y-4 text-sm text-white/90">
                            <div className="bg-black/30 rounded-lg p-4">
                                <div className="font-semibold text-pink-300 mb-2">🔋 Energie-Level Anforderung:</div>
                                <p>
                                    {avgBalance > 2 ?
                                        `Dieser Ort erfordert HOHE mentale Energie (Top-Down Dominanz). Die starke konzeptuelle Filterung bedeutet: Menschen müssen aktiv ihre Wahrnehmung kontrollieren und Reize unterdrücken. Empfehlung: Bewusste Pausen einplanen, da kontinuierliche kognitive Kontrolle erschöpfend wirkt.` :
                                        avgBalance > 1.2 ?
                                            `Moderater Energie-Aufwand durch leichte Top-Down Präferenz. Der Ort verlangt nach strukturiertem Denken, erlaubt aber noch Flexibilität. Ideal für produktive Arbeit mit gelegentlichen kreativen Phasen.` :
                                            avgBalance < 0.5 ?
                                                `NIEDRIGE Filterkraft, HOHE Reizoffenheit (Bottom-Up Dominanz). Dieser Ort überflutet mit Sinneseindrücken. Energie wird benötigt, um nicht überwältigt zu werden. Empfehlung: Bewusste Abgrenzung und Fokussierungstechniken einsetzen.` :
                                                `Ausgewogener Energie-Fluss. Der Standort ermöglicht natürliche Regulation zwischen Offenheit und Schutz. Optimale Bedingungen für emotionale Stabilität.`
                                    }
                                </p>
                            </div>

                            <div className="bg-black/30 rounded-lg p-4">
                                <div className="font-semibold text-cyan-300 mb-2">🌊 Kollektive Wahrnehmungsfeld:</div>
                                <p>
                                    Die Ellipsen-Überlagerung zeigt das "emotionale Klima" des Ortes.
                                    {avgBalance > 1.5 ?
                                        ` Die schmalen horizontalen Formen signalisieren: Hier wird gefiltert, kontrolliert, abgegrenzt. ${topDownDominant} Personen haben Schutzbarrieren hochgefahren - möglicherweise eine stressige oder fordernde Umgebung.` :
                                        avgBalance < 0.67 ?
                                            ` Die breiten horizontalen Formen zeigen: Offene Wahrnehmung dominiert. ${bottomUpDominant} Menschen sind durchlässig für Eindrücke - entweder ein inspirierender oder ein überstimulierender Ort.` :
                                            ` Die kreisförmige Überlagerung deutet auf harmonisches Gleichgewicht hin. Menschen fühlen sich hier sicher genug, um offen zu sein, aber nicht überfordert.`
                                    }
                                </p>
                            </div>

                            <div className="bg-black/30 rounded-lg p-4">
                                <div className="font-semibold text-green-300 mb-2">💚 Schutzbarrieren-Empfehlung:</div>
                                <p>
                                    Basierend auf {locationGroup.length} Messungen:
                                    {avgBalance > 2 ?
                                        ` Dieser Ort verlangt starke mentale Grenzen. Wenn du dich erschöpft fühlst, liegt es nicht an dir - die Umgebung fordert konstante Top-Down Regulierung. Bewusste Entspannung außerhalb ist essentiell.` :
                                        avgBalance < 0.5 ?
                                            ` Hier ist bewusste Abschirmung nötig. Die Bottom-Up Dominanz zeigt: Viele lassen alles ungefiltert herein. Wenn du sensibel bist, etabliere klare energetische Grenzen (Atemtechniken, mentale Visualisierung).` :
                                            ` Dieser Ort unterstützt natürliche Selbstregulation. Die Balance erlaubt dir, intuitiv zu entscheiden, wann du dich öffnest und wann du dich schützt.`
                                    }
                                </p>
                            </div>

                            <div className="bg-gradient-to-r from-yellow-500/20 to-red-500/20 rounded-lg p-4 border border-yellow-500/40">
                                <div className="font-semibold text-yellow-300 mb-2">⚡ Deine Anpassungs-Strategie:</div>
                                <p className="text-xs">
                                    Vergleiche DEINE Ellipse mit dem Durchschnitt. Große Abweichung = mehr Energie nötig, um dich anzupassen.
                                    Kleine Abweichung = du schwingst natürlich mit dem Ort.
                                    Nutze diese Erkenntnis für emotionale Selbstfürsorge: An unpassenden Orten bewusst Pausen machen!
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <button
                    onClick={() => setShowLocationAnalysis(false)}
                    className="w-full bg-white/10 hover:bg-white/20 py-3 rounded-xl transition"
                >
                    Schließen
                </button>
            </div>
        );
    };

    if (showLocationAnalysis) {
        return (
            <div className="min-h-screen bg-black p-4 overflow-y-auto">
                <div className="max-w-4xl mx-auto pt-safe pb-safe">
                    <LocationAnalysis />
                </div>
            </div>
        );
    }

    if (showAdmin) {
        return (
            <div className="min-h-screen bg-black p-4 overflow-y-auto">
                <div className="max-w-6xl mx-auto bg-gradient-to-br from-gray-900 to-gray-800 rounded-3xl p-6 text-white border border-white/10">
                    <div className="flex justify-between items-center mb-6">
                        <h1 className="text-3xl font-bold flex items-center gap-2">
                            <Database size={32} className="text-purple-400" />
                            Admin Panel
                        </h1>
                        <button
                            onClick={() => setShowAdmin(false)}
                            className="bg-white/10 hover:bg-white/20 p-2 rounded-lg transition"
                        >
                            <X size={24} />
                        </button>
                    </div>

                    <div className="mb-4 flex justify-between items-center">
                        <div className="text-lg">
                            Gespeicherte Messungen: <span className="font-bold text-purple-400">{configurations.length}</span>
                        </div>
                        <button
                            onClick={clearAllData}
                            className="bg-red-500/80 hover:bg-red-600 px-4 py-2 rounded-lg transition"
                        >
                            Alle löschen
                        </button>
                    </div>

                    <div className="grid gap-4 max-h-[70vh] overflow-y-auto">
                        {configurations.length === 0 ? (
                            <div className="text-center py-12 text-white/40">
                                Keine Daten vorhanden
                            </div>
                        ) : (
                            configurations.map((config) => (
                                <div
                                    key={config.id}
                                    className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl p-4 hover:from-gray-700 hover:to-gray-800 transition border border-white/10"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-2">
                                                <Clock size={16} className="text-blue-400" />
                                                <span className="text-sm">
                                                    {new Date(config.timestamp).toLocaleString('de-DE')}
                                                </span>
                                            </div>
                                            {config.gps && (
                                                <div className="flex items-center gap-2 mb-2">
                                                    <MapPin size={16} className="text-green-400" />
                                                    <span className="text-sm font-mono">
                                                        {config.gps.lat}°, {config.gps.lon}°
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            onClick={() => deleteConfiguration(config.id)}
                                            className="bg-red-500/50 hover:bg-red-600 p-2 rounded-lg transition"
                                        >
                                            <X size={16} />
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="bg-yellow-500/10 rounded-lg p-3 border border-yellow-500/30">
                                            <div className="text-yellow-400 font-semibold mb-2">Bottom-Up</div>
                                            <div>Hauptachse: {config.bottomUp.major}px</div>
                                            <div>Nebenachse: {config.bottomUp.minor}px</div>
                                            <div>Exzentrizität: {config.eccentricities.bottomUp.toFixed(3)}</div>
                                        </div>
                                        <div className="bg-green-500/10 rounded-lg p-3 border border-green-500/30">
                                            <div className="text-green-400 font-semibold mb-2">Top-Down</div>
                                            <div>Hauptachse: {config.topDown.major}px</div>
                                            <div>Nebenachse: {config.topDown.minor}px</div>
                                            <div>Exzentrizität: {config.eccentricities.topDown.toFixed(3)}</div>
                                        </div>
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-white/10">
                                        <div className="flex items-center justify-between">
                                            <span className="flex items-center gap-2">
                                                <TrendingUp size={16} />
                                                Balance:
                                            </span>
                                            <span
                                                className="font-bold px-3 py-1 rounded-full"
                                                style={{ backgroundColor: getBalanceColor(config.balance) }}
                                            >
                                                {config.balance.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-black text-white overflow-hidden" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
            <div className="max-w-4xl mx-auto p-4">
                <h1 className="text-3xl font-bold text-center mb-6 bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                    🧠 Wahrnehmungsmodell
                </h1>

                <div
                    className="relative rounded-2xl mb-6 touch-none"
                    style={{
                        width: '100%',
                        height: '500px',
                        background: 'radial-gradient(circle at center, #1a1a2e 0%, #000000 100%)'
                    }}
                    onMouseMove={handlePointerMove}
                    onMouseUp={handlePointerUp}
                    onMouseLeave={handlePointerUp}
                    onTouchMove={handlePointerMove}
                    onTouchEnd={handlePointerUp}
                >
                    <svg
                        ref={svgRef}
                        width="100%"
                        height="100%"
                        viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
                        preserveAspectRatio="xMidYMid meet"
                    >
                        <defs>
                            <radialGradient id="bottomUpGradient" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" style={{ stopColor: getGradientColor(bottomUpMajor, 'bottomUp'), stopOpacity: 0.6 }} />
                                <stop offset="100%" style={{ stopColor: getGradientColor(bottomUpMajor, 'bottomUp'), stopOpacity: 0 }} />
                            </radialGradient>
                            <radialGradient id="topDownGradient" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" style={{ stopColor: getGradientColor(topDownMajor, 'topDown'), stopOpacity: 0.6 }} />
                                <stop offset="100%" style={{ stopColor: getGradientColor(topDownMajor, 'topDown'), stopOpacity: 0 }} />
                            </radialGradient>

                            <filter id="glow">
                                <feGaussianBlur stdDeviation="4" result="coloredBlur" />
                                <feMerge>
                                    <feMergeNode in="coloredBlur" />
                                    <feMergeNode in="SourceGraphic" />
                                </feMerge>
                            </filter>
                        </defs>

                        {/* Bottom-Up Ellipse mit Gradient Fill */}
                        <ellipse
                            cx={centerX}
                            cy={centerY}
                            rx={bottomUpMajor}
                            ry={bottomUpMinor}
                            fill="url(#bottomUpGradient)"
                            stroke={getGradientColor(bottomUpMajor, 'bottomUp')}
                            strokeWidth="3"
                            filter="url(#glow)"
                            style={{ cursor: isDragging === 'bottomUp' ? 'grabbing' : 'grab' }}
                            onMouseDown={(e) => handlePointerDown(e, 'bottomUp')}
                            onTouchStart={(e) => handlePointerDown(e, 'bottomUp')}
                        />

                        {/* Top-Down Ellipse mit Gradient Fill */}
                        <ellipse
                            cx={centerX}
                            cy={centerY}
                            rx={topDownMinor}
                            ry={topDownMajor}
                            fill="url(#topDownGradient)"
                            stroke={getGradientColor(topDownMajor, 'topDown')}
                            strokeWidth="3"
                            filter="url(#glow)"
                            style={{ cursor: isDragging === 'topDown' ? 'grabbing' : 'grab' }}
                            onMouseDown={(e) => handlePointerDown(e, 'topDown')}
                            onTouchStart={(e) => handlePointerDown(e, 'topDown')}
                        />

                        {/* Intersection Area */}
                        <ellipse
                            cx={centerX}
                            cy={centerY}
                            rx={Math.min(bottomUpMinor, topDownMinor)}
                            ry={Math.min(bottomUpMinor, topDownMinor)}
                            fill="rgba(255, 255, 255, 0.05)"
                            stroke="white"
                            strokeWidth="1"
                            strokeDasharray="5,5"
                            opacity="0.5"
                            pointerEvents="none"
                        />

                        {/* Interactive Points mit Glow */}
                        <circle
                            cx={centerX + bottomUpMajor}
                            cy={centerY}
                            r="10"
                            fill={getGradientColor(bottomUpMajor, 'bottomUp')}
                            filter="url(#glow)"
                            style={{ cursor: 'grab' }}
                            onMouseDown={(e) => handlePointerDown(e, 'bottomUp')}
                            onTouchStart={(e) => handlePointerDown(e, 'bottomUp')}
                        />
                        <circle
                            cx={centerX}
                            cy={centerY - topDownMajor}
                            r="10"
                            fill={getGradientColor(topDownMajor, 'topDown')}
                            filter="url(#glow)"
                            style={{ cursor: 'grab' }}
                            onMouseDown={(e) => handlePointerDown(e, 'topDown')}
                            onTouchStart={(e) => handlePointerDown(e, 'topDown')}
                        />
                    </svg>
                </div>

                {/* Balance Indicator */}
                <div className="h-10 bg-gradient-to-r from-red-500 via-yellow-400 to-green-500 rounded-full relative mb-6 shadow-lg">
                    <div
                        className="absolute top-1/2 -translate-y-1/2 w-4 h-14 bg-white rounded-full shadow-2xl transition-all duration-300"
                        style={{ left: `${Math.max(0, Math.min(100, 50 + (balance - 1) * 25))}%`, filter: 'drop-shadow(0 0 10px rgba(255,255,255,0.5))' }}
                    />
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-gradient-to-br from-yellow-500/20 to-orange-500/20 rounded-xl p-4 border border-yellow-500/30">
                        <div className="text-yellow-400 font-semibold mb-2 flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full" style={{ background: getGradientColor(bottomUpMajor, 'bottomUp') }} />
                            Bottom-Up
                        </div>
                        <div className="text-sm space-y-1">
                            <div>Exzentrizität: <span className="font-bold">{eccBU.toFixed(3)}</span></div>
                            <div className="text-xs text-white/50">Stimulus-getrieben</div>
                        </div>
                    </div>
                    <div className="bg-gradient-to-br from-green-500/20 to-cyan-500/20 rounded-xl p-4 border border-green-500/30">
                        <div className="text-green-400 font-semibold mb-2 flex items-center gap-2">
                            <div className="w-4 h-4 rounded-full" style={{ background: getGradientColor(topDownMajor, 'topDown') }} />
                            Top-Down
                        </div>
                        <div className="text-sm space-y-1">
                            <div>Exzentrizität: <span className="font-bold">{eccTD.toFixed(3)}</span></div>
                            <div className="text-xs text-white/50">Konzept-getrieben</div>
                        </div>
                    </div>
                </div>

                <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-xl p-4 mb-6 border border-purple-500/30">
                    <div className="flex justify-between items-center">
                        <span className="font-semibold">Balance:</span>
                        <span className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
                            {balance.toFixed(2)}
                        </span>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 mb-4">
                    <button
                        onClick={saveConfiguration}
                        className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-lg"
                    >
                        <Save size={20} />
                        Speichern
                    </button>
                    <button
                        onClick={resetConfiguration}
                        className="flex-1 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-lg"
                    >
                        <RotateCcw size={20} />
                        Reset
                    </button>
                </div>

                <button
                    onClick={() => setShowAdmin(true)}
                    className="w-full bg-gradient-to-r from-gray-800 to-gray-900 hover:from-gray-700 hover:to-gray-800 py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-lg border border-white/10 mb-4"
                >
                    <Database size={20} />
                    Admin Panel ({configurations.length} Messungen)
                </button>

                {gpsPosition && getLocationGroup().length > 0 && (
                    <button
                        onClick={() => setShowLocationAnalysis(true)}
                        className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 py-4 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-lg animate-pulse"
                    >
                        <Users size={20} />
                        Standortanalyse anzeigen ({getLocationGroup().length} Nutzer)
                    </button>
                )}

                {gpsPosition && (
                    <div className="mt-6 text-center text-sm text-white/40 font-mono bg-black/40 rounded-lg py-2 border border-white/5">
                        📍 {gpsPosition.lat}°, {gpsPosition.lon}°
                    </div>
                )}
            </div>
        </div>
    );
};

export default EllipsePerceptionApp;