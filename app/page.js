'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { MapPin, Navigation, Plus, Trash2, BarChart3, Lock, ExternalLink, Compass, Utensils, Sparkles, Info } from 'lucide-react';

// חיבור למסד הנתונים שלך
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

// סיסמת ניהול ברירת מחדל (תוכל לשנות בהגדרות Vercel)
const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || '123456';

export default function GeorgiaGuideApp() {
  const [places, setPlaces] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('הכל');
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [stats, setStats] = useState({ views: 0, clicks: 0, topPlaces: [] });
  const [loading, setLoading] = useState(true);

  // שדות טופס הוספת מקום חדש
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('מסעדות');
  const [newDesc, setNewDesc] = useState('');
  const [newCoords, setNewCoords] = useState('');
  const [newMapsUrl, setNewMapsUrl] = useState('');

  const mapRef = useRef(null);
  const leafletMap = useRef(null);
  const markersLayer = useRef(null);

  // טעינת נתונים ורישום כניסה
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    fetchPlaces();
    trackEvent('page_view', 'דף ראשי');
  }, []);

  // אתחול מפה חיה (Leaflet + OpenStreetMap)
  useEffect(() => {
    if (typeof window === 'undefined' || !mapRef.current || leafletMap.current) return;

    const loadMap = async () => {
      const L = (await import('leaflet')).default;
      // טעינת עיצוב המפה
      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      leafletMap.current = L.map(mapRef.current).setView([41.7151, 44.8271], 12); // מרכז טביליסי
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap'
      }).addTo(leafletMap.current);

      markersLayer.current = L.layerGroup().addTo(leafletMap.current);
      updateMarkers(places);
    };

    loadMap();
  }, [loading]);

  // עדכון סיכות על המפה בכל שינוי בסינון או במקומות
  useEffect(() => {
    updateMarkers(filteredPlaces);
  }, [places, selectedCategory]);

  const updateMarkers = async (items) => {
    if (!leafletMap.current || !markersLayer.current) return;
    const L = (await import('leaflet')).default;
    markersLayer.current.clearLayers();

    const customIcon = L.divIcon({
      className: 'custom-pin',
      html: `<div style="background-color:#2563eb;width:24px;height:24px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    items.forEach((place) => {
      if (place.lat && place.lng) {
        const marker = L.marker([place.lat, place.lng], { icon: customIcon })
          .bindPopup(`
            <div dir="rtl" style="font-family:sans-serif;text-align:right;min-width:160px;">
              <strong style="font-size:14px;color:#1e3a8a;">${place.name}</strong>
              <p style="margin:4px 0;font-size:12px;color:#475569;">${place.description || ''}</p>
              ${place.google_maps_url ? `<a href="${place.google_maps_url}" target="_blank" style="color:#2563eb;font-weight:bold;font-size:12px;text-decoration:none;">פתח ניווט בגוגל מפות ↗</a>` : ''}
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
      alert('יש להזין קואורדינטות תקינות מגוגל מפות (לדוגמה: 41.7151, 44.8271)');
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const categories = ['הכל', 'מסעדות', 'אטרקציות', 'טיפים', 'קניות'];
  const filteredPlaces = selectedCategory === 'הכל' ? places : places.filter((p) => p.category === selectedCategory);

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      {/* כותרת עליונה */}
      <header className="bg-gradient-to-l from-blue-900 to-blue-700 text-white p-5 shadow-md">
        <div className="max-w-3xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">ISRAEL2GEORGIA-TOURS</h1>
            <p className="text-blue-100 text-sm mt-1">המדריך האישי והמפה האינטראקטיבית שלכם בגאורגיה</p>
          </div>
          <a
            href="https://wa.me/995555000000"
            target="_blank"
            onClick={() => trackEvent('whatsapp_click', 'כפתור וואטסאפ ראשי')}
            className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-full text-sm font-semibold shadow transition"
          >
            דברו עם זוראבי
          </a>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 space-y-6">
        {/* פאנל ניהול (גלוי רק לאחר התחברות) */}
        {isAdmin && (
          <section className="bg-white border-2 border-blue-600 rounded-2xl p-5 shadow-lg space-y-6">
            <div className="flex justify-between items-center border-b pb-3">
              <h2 className="text-lg font-bold text-blue-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5" /> פאנל ניהול וסטטיסטיקות
              </h2>
              <button onClick={() => setIsAdmin(false)} className="text-sm text-slate-500 hover:text-red-600">
                יציאה מניהול
              </button>
            </div>

            {/* נתוני סטטיסטיקה */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 p-4 rounded-xl text-center">
                <div className="text-3xl font-extrabold text-blue-700">{stats.views}</div>
                <div className="text-xs text-slate-600 mt-1">כניסות למדריך</div>
              </div>
              <div className="bg-emerald-50 p-4 rounded-xl text-center">
                <div className="text-3xl font-extrabold text-emerald-700">{stats.clicks}</div>
                <div className="text-xs text-slate-600 mt-1">לחיצות על מקומות/ניווט</div>
              </div>
            </div>

            {stats.topPlaces.length > 0 && (
              <div className="bg-slate-50 p-3 rounded-xl text-sm">
                <div className="font-semibold mb-2 text-slate-700">המקומות הנצפים ביותר:</div>
                <ul className="space-y-1">
                  {stats.topPlaces.map(([name, count]) => (
                    <li key={name} className="flex justify-between text-slate-600">
                      <span>{name}</span>
                      <span className="font-bold text-blue-700">{count} לחיצות</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* טופס הוספת מקום חדש */}
            <form onSubmit={handleAddPlace} className="space-y-3 border-t pt-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-1">
                <Plus className="w-4 h-4" /> הוספת מקום חדש למפה
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="שם המקום (לדוגמה: מסעדת צ׳יסקווילי)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  className="border rounded-lg p-2.5 text-sm w-full"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="border rounded-lg p-2.5 text-sm w-full bg-white"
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
                className="border rounded-lg p-2.5 text-sm w-full"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="קואורדינטות מגוגל מפות (למשל: 41.7151, 44.8271)"
                  value={newCoords}
                  onChange={(e) => setNewCoords(e.target.value)}
                  required
                  dir="ltr"
                  className="border rounded-lg p-2.5 text-sm w-full text-left"
                />
                <input
                  type="url"
                  placeholder="קישור לניווט בגוגל מפות (Google Maps Link)"
                  value={newMapsUrl}
                  onChange={(e) => setNewMapsUrl(e.target.value)}
                  dir="ltr"
                  className="border rounded-lg p-2.5 text-sm w-full text-left"
                />
              </div>
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-lg transition">
                שמור והוסף למפה עכשיו
              </button>
            </form>
          </section>
        )}

        {/* מפה אינטראקטיבית חיה */}
        <section className="bg-white rounded-2xl shadow-sm border overflow-hidden">
          <div ref={mapRef} className="w-full h-72 sm:h-96 z-0" />
        </section>

        {/* סינון קטגוריות */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-700 border hover:bg-slate-100'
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
            <div className="bg-white rounded-2xl p-8 text-center border text-slate-500">
              עדיין לא נוספו מקומות בקטגוריה זו. היכנס לפאנל הניהול למטה כדי להוסיף!
            </div>
          ) : (
            filteredPlaces.map((place) => (
              <div key={place.id} className="bg-white rounded-2xl p-4 shadow-sm border flex flex-col sm:flex-row justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {place.category}
                    </span>
                    <h3 className="font-bold text-lg text-slate-900">{place.name}</h3>
                  </div>
                  {place.description && <p className="text-sm text-slate-600 leading-relaxed">{place.description}</p>}
                </div>

                <div className="flex sm:flex-col justify-end gap-2 shrink-0">
                  <button
                    onClick={() => focusOnMap(place)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition"
                  >
                    <MapPin className="w-4 h-4 text-blue-600" /> הצג במפה
                  </button>
                  {place.google_maps_url && (
                    <a
                      href={place.google_maps_url}
                      target="_blank"
                      onClick={() => trackEvent('place_click', place.name + ' (ניווט)')}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition"
                    >
                      <Navigation className="w-4 h-4" /> נווט לשם
                    </a>
                  )}
                  {isAdmin && (
                    <button
                      onClick={() => handleDeletePlace(place.id)}
                      className="flex items-center justify-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-semibold transition"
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

      {/* כפתור כניסת מנהל בתחתית */}
      <footer className="max-w-3xl mx-auto px-4 mt-10 text-center">
        {!isAdmin && !showLogin && (
          <button
            onClick={() => setShowLogin(true)}
            className="text-xs text-slate-400 hover:text-slate-600 inline-flex items-center gap-1"
          >
            <Lock className="w-3 h-3" /> כניסת מנהל
          </button>
        )}

        {showLogin && (
          <form onSubmit={handleAdminLogin} className="inline-flex items-center gap-2 bg-white p-2 rounded-xl border shadow-sm">
            <input
              type="password"
              placeholder="סיסמת ניהול"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="border rounded-lg px-3 py-1.5 text-sm w-36"
            />
            <button type="submit" className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium">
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
