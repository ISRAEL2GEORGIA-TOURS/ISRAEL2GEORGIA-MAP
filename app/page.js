'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { MapPin, Navigation, Plus, Trash2, BarChart3, Lock, Plane, CreditCard, Star, ShieldCheck, PhoneCall } from 'lucide-react';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'BLACKACE888';

export default function GeorgiaGuideApp() {
  const [places, setPlaces] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('הכל');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [stats, setStats] = useState({ views: 0, clicks: 0, topPlaces: [] });
  const [loading, setLoading] = useState(true);

  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('מסעדות');
  const [newDesc, setNewDesc] = useState('');
  const [newCoords, setNewCoords] = useState('');
  const [newMapsUrl, setNewMapsUrl] = useState('');

  const mapRef = useRef(null);
  const leafletMap = useRef(null);
  const markersLayer = useRef(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    fetchPlaces();
    trackEvent('page_view', 'דף ראשי');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current || leafletMap.current) return;

    const initMap = async () => {
      try {
        const L = (await import('leaflet')).default;
        leafletMap.current = L.map(mapRef.current, { scrollWheelZoom: false }).setView([41.7151, 44.8271], 12);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap'
        }).addTo(leafletMap.current);

        markersLayer.current = L.layerGroup().addTo(leafletMap.current);
        setTimeout(() => {
          leafletMap.current?.invalidateSize();
        }, 300);
        updateMarkers(places);
      } catch (err) {
        console.error('Map init error:', err);
      }
    };

    initMap();
  }, [loading]);

  useEffect(() => {
    updateMarkers(filteredPlaces);
  }, [places, selectedCategory]);

  const updateMarkers = async (items) => {
    if (!leafletMap.current || !markersLayer.current) return;
    const L = (await import('leaflet')).default;
    markersLayer.current.clearLayers();

    const customIcon = L.divIcon({
      className: 'custom-pin',
      html: `<div style="background:linear-gradient(135deg,#1d4ed8,#3b82f6);width:28px;height:28px;border-radius:50%;border:3px solid white;box-shadow:0 4px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:12px;">📍</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });

    items.forEach((place) => {
      if (place.lat && place.lng) {
        const marker = L.marker([place.lat, place.lng], { icon: customIcon })
          .bindPopup(`
            <div dir="rtl" style="font-family:sans-serif;text-align:right;min-width:180px;padding:4px;">
              <strong style="font-size:15px;color:#1e3a8a;display:block;margin-bottom:4px;">${place.name}</strong>
              <p style="margin:0 0 8px 0;font-size:12px;color:#475569;line-height:1.4;">${place.description || ''}</p>
              ${place.google_maps_url ? `<a href="${place.google_maps_url}" target="_blank" style="display:inline-block;background:#2563eb;color:white;padding:5px 10px;border-radius:6px;font-weight:bold;font-size:12px;text-decoration:none;">פתח ניווט בגוגל מפות ↗</a>` : ''}
            </div>
          `);
        markersLayer.current.addLayer(marker);
      }
    });
  };

  const fetchPlaces = async () => {
    const { data, error } = await supabase.from('places').select('*').order('created_at', { ascending: false });
    if (!error && data) setPlaces(data);
    setLoading(false);
  };

  const fetchStats = async () => {
    const { data } = await supabase.from('analytics_events').select('*');
    if (!data) return;
    const views = data.filter((e) => e.event_type === 'page_view').length;
    const clicks = data.filter((e) => e.event_type === 'place_click').length;

    const counts = {};
    data.filter((e) => e.event_type === 'place_click').forEach((e) => {
      counts[e.target_name] = (counts[e.target_name] || 0) + 1;
    });
    const topPlaces = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    setStats({ views, clicks, topPlaces });
  };

  const trackEvent = async (eventType, targetName) => {
    if (!supabase) return;
    await supabase.from('analytics_events').insert([{ event_type: eventType, target_name: targetName }]);
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (passwordInput === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setShowLogin(false);
      setPasswordInput('');
      fetchStats();
    } else {
      alert('סיסמה שגויה');
    }
  };

  const handleAddPlace = async (e) => {
    e.preventDefault();
    const parts = newCoords.split(',').map((s) => parseFloat(s.trim()));
    if (parts.length !== 2 || isNaN(parts[0]) || isNaN(parts[1])) {
      alert('יש להזין קואורדינטות מגוגל מפות (לדוגמה: 41.6934, 44.8015)');
      return;
    }

    const { error } = await supabase.from('places').insert([{
      name: newName,
      category: newCategory,
      description: newDesc,
      lat: parts[0],
      lng: parts[1],
      google_maps_url: newMapsUrl
    }]);

    if (!error) {
      setNewName('');
      setNewDesc('');
      setNewCoords('');
      setNewMapsUrl('');
      fetchPlaces();
    } else {
      alert('שגיאה בשמירה: ' + error.message);
    }
  };

  const handleDeletePlace = async (id) => {
    if (!confirm('למחוק מקום זה מהמפה?')) return;
    await supabase.from('places').delete().eq('id', id);
    fetchPlaces();
  };

  const focusOnMap = (place) => {
    trackEvent('place_click', place.name);
    if (leafletMap.current && place.lat && place.lng) {
      leafletMap.current.flyTo([place.lat, place.lng], 16);
      window.scrollTo({ top: 180, behavior: 'smooth' });
    }
  };

  const categories = ['הכל', 'מסעדות', 'אטרקציות', 'טיפים', 'קניות'];
  const filteredPlaces = selectedCategory === 'הכל' ? places : places.filter((p) => p.category === selectedCategory);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 text-slate-900 font-sans pb-20">
      {/* באנר עליון יוקרתי */}
      <header className="bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 text-white pt-8 pb-12 px-5 shadow-xl relative overflow-hidden">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-semibold px-3 py-1 rounded-full mb-3">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" /> מדריך רשמי למטיילים בגאורגיה
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">ISRAEL2GEORGIA-TOURS</h1>
            <p className="text-blue-200 text-sm sm:text-base mt-1.5 max-w-xl">
              זוראבי – נהג ומדריך דובר עברית | מפה חיה, מסעדות מומלצות, אטרקציות וטיפים לטיול מושלם
            </p>
          </div>
          <a
            href="https://wa.me/995555000000"
            target="_blank"
            onClick={() => trackEvent('whatsapp_click', 'כפתור וואטסאפ ראשי')}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-3 rounded-2xl text-sm font-bold shadow-lg shadow-emerald-950/30 flex items-center gap-2 transition transform hover:-translate-y-0.5 shrink-0"
          >
            <PhoneCall className="w-4 h-4" /> דברו איתי בוואטסאפ
          </a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 -mt-6 space-y-6 relative z-20">
        {/* פאנל ניהול */}
        {isAdmin && (
          <section className="bg-white border-2 border-blue-600 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex justify-between items-center border-b pb-3">
              <h2 className="text-lg font-extrabold text-blue-950 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" /> פאנל ניהול וסטטיסטיקות
              </h2>
              <button onClick={() => setIsAdmin(false)} className="text-sm font-semibold text-slate-500 hover:text-red-600">
                יציאה מניהול
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 p-4 rounded-2xl text-center">
                <div className="text-3xl font-black text-blue-700">{stats.views}</div>
                <div className="text-xs font-semibold text-slate-600 mt-1">כניסות למדריך</div>
              </div>
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 p-4 rounded-2xl text-center">
                <div className="text-3xl font-black text-emerald-700">{stats.clicks}</div>
                <div className="text-xs font-semibold text-slate-600 mt-1">לחיצות על מקומות וניווט</div>
              </div>
            </div>

            {stats.topPlaces.length > 0 && (
              <div className="bg-slate-50 p-4 rounded-2xl text-sm border">
                <div className="font-bold mb-2 text-slate-800">המקומות הכי מבוקשים אצל הלקוחות:</div>
                <ul className="space-y-1.5">
                  {stats.topPlaces.map(([name, count]) => (
                    <li key={name} className="flex justify-between text-slate-600">
                      <span>{name}</span>
                      <span className="font-bold text-blue-700">{count} לחיצות</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleAddPlace} className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-blue-600" /> הוספת מקום חדש למפה
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="שם המקום (למשל: מסעדת צ׳יסקווילי)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="border border-slate-300 rounded-xl p-3 text-sm w-full focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="border border-slate-300 rounded-xl p-3 text-sm w-full bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="מסעדות">מסעדות</option>
                  <option value="אטרקציות">אטרקציות</option>
                  <option value="טיפים">טיפים</option>
                  <option value="קניות">קניות</option>
                </select>
              </div>
              <textarea
                placeholder="תיאור קצר והמלצה ללקוחות..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                rows={2}
                className="border border-slate-300 rounded-xl p-3 text-sm w-full focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="קואורדינטות מגוגל מפות (למשל: 41.6934, 44.8015)"
                  value={newCoords}
                  onChange={(e) => setNewCoords(e.target.value)}
                  required
                  dir="ltr"
                  className="border border-slate-300 rounded-xl p-3 text-sm w-full text-left focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <input
                  type="url"
                  placeholder="קישור לניווט בגוגל מפות (Google Maps Link)"
                  value={newMapsUrl}
                  onChange={(e) => setNewMapsUrl(e.target.value)}
                  dir="ltr"
                  className="border border-slate-300 rounded-xl p-3 text-sm w-full text-left focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow transition">
                שמור והוסף למפה עכשיו
              </button>
            </form>
          </section>
        )}

        {/* מפה אינטראקטיבית */}
        <section className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b bg-slate-50 flex justify-between items-center">
            <span className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" /> מפת ההמלצות של טביליסי וגאורגיה
            </span>
            <span className="text-xs text-slate-500">לחצו על סיכה לפרטים וניווט</span>
          </div>
          <div ref={mapRef} style={{ height: '380px', width: '100%' }} className="z-0 bg-slate-200" />
        </section>

        {/* כרטיסי מידע מהירים לפני טיסה */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-3">
            <div className="bg-blue-50 p-2.5 rounded-xl text-blue-600 shrink-0"><Plane className="w-5 h-5" /></div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">סים ואינטרנט בשדה</h3>
              <p className="text-xs text-slate-500 mt-1">מומלץ לרכוש Magti בדוכן בשדה התעופה – קליטה מעולה גם בהרים.</p>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-3">
            <div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600 shrink-0"><CreditCard className="w-5 h-5" /></div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">המרת מטבע</h3>
              <p className="text-xs text-slate-500 mt-1">הביאו דולר או יורו והמירו ללארי (GEL) בצ׳יינג׳ים בעיר – שער עדיף משמעותית.</p>
            </div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-3">
            <div className="bg-amber-50 p-2.5 rounded-xl text-amber-600 shrink-0"><ShieldCheck className="w-5 h-5" /></div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">טיולים והעברות</h3>
              <p className="text-xs text-slate-500 mt-1">רכבים ממוזגים ונהגים דוברי עברית לכל היעדים – ללא צורך במקדמה.</p>
            </div>
          </div>
        </section>

        {/* סינון קטגוריות */}
        <div className="flex gap-2 overflow-x-auto py-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-5 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* רשימת המקומות */}
        <section className="space-y-3">
          {loading ? (
            <div className="text-center py-10 text-slate-500">טוען המלצות ומפה...</div>
          ) : filteredPlaces.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-slate-500">
              עדיין לא נוספו מקומות בקטגוריה זו. היכנס לפאנל הניהול למטה כדי להוסיף את ההמלצה הראשונה!
            </div>
          ) : (
            filteredPlaces.map((place) => (
              <div key={place.id} className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 flex flex-col sm:flex-row justify-between gap-4 hover:shadow-md transition">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700">
                      {place.category}
                    </span>
                    <h3 className="font-extrabold text-lg text-slate-900">{place.name}</h3>
                  </div>
                  {place.description && <p className="text-sm text-slate-600 leading-relaxed">{place.description}</p>}
                </div>

                <div className="flex sm:flex-col justify-end gap-2 shrink-0">
                  <button
                    onClick={() => focusOnMap(place)}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                  >
                    <MapPin className="w-4 h-4 text-blue-600" /> הצג במפה
                  </button>
                  {place.google_maps_url && (
                    <a
                      href={place.google_maps_url}
                      target="_blank"
                      onClick={() => trackEvent('place_click', place.name + ' (ניווט)')}
                      className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition"
                    >
                      <Navigation className="w-4 h-4" /> נווט לשם
                    </a>
                  )}
                  {isAdmin && (
                    <button
                      onClick={() => handleDeletePlace(place.id)}
                      className="flex items-center justify-center gap-1 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> מחק
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      </main>

      {/* כניסת מנהל */}
      <footer className="max-w-4xl mx-auto px-4 mt-12 text-center">
        {!isAdmin && !showLogin && (
          <button
            onClick={() => setShowLogin(true)}
            className="text-xs text-slate-400 hover:text-slate-600 inline-flex items-center gap-1.5 bg-white px-4 py-2 rounded-full border shadow-sm"
          >
            <Lock className="w-3.5 h-3.5" /> כניסת מנהל
          </button>
        )}

        {showLogin && (
          <form onSubmit={handleAdminLogin} className="inline-flex items-center gap-2 bg-white p-2.5 rounded-2xl border shadow-md">
            <input
              type="password"
              placeholder="סיסמת ניהול"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm w-40 outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-bold">
              כניסה
            </button>
            <button type="button" onClick={() => setShowLogin(false)} className="text-xs text-slate-400 px-2">
              ביטול
            </button>
          </form>
        )}
      </footer>
    </div>
  );
}
