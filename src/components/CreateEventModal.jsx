import React, { useState } from 'react';
import { Calendar, X, MapPin, Navigation, Video, Loader2, Map as MapIcon, Search } from 'lucide-react';
import InteractiveMapView from './InteractiveMapView';
import { useGoogleAuth, createGoogleMeetSpace } from '../lib/googleApis';
import {
  CAMPUS_DEFAULT_COORDS,
  CAMPUS_PRESET_PINS,
  snapToNearestRoad,
  searchVenueLocation,
} from '../utils/mapsAndCaldav';

export default function CreateEventModal({ isOpen, onClose, onSubmit, onCreateEvent }) {
  const { token: googleToken, signIn } = useGoogleAuth();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('18:00');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [coords, setCoords] = useState(null); // { lat, lng }
  const [meetUrl, setMeetUrl] = useState('');
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [venueQuery, setVenueQuery] = useState('');
  const [searchingVenue, setSearchingVenue] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [meetLoading, setMeetLoading] = useState(false);
  const [helperMsg, setHelperMsg] = useState('');

  if (!isOpen) return null;

  const handleUseCurrentLocation = () => {
    setHelperMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCoords({ lat: CAMPUS_DEFAULT_COORDS.lat, lng: CAMPUS_DEFAULT_COORDS.lng });
      setLocation(CAMPUS_DEFAULT_COORDS.label);
      setShowMapPicker(true);
      setHelperMsg('Geolocation unavailable — pinned JECRC University, Jaipur.');
      return;
    }

    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const rawLat = pos.coords.latitude;
        const rawLng = pos.coords.longitude;
        const snapped = await snapToNearestRoad(rawLat, rawLng);
        setCoords({ lat: snapped.lat, lng: snapped.lng });
        setLocation(snapped.snappedAddress);
        setShowMapPicker(true);
        setHelperMsg(snapped.snapped ? 'Snapped to nearest road via Google Roads API.' : 'Attached current GPS coordinates.');
        setLocLoading(false);
      },
      () => {
        setCoords({ lat: CAMPUS_DEFAULT_COORDS.lat, lng: CAMPUS_DEFAULT_COORDS.lng });
        setLocation(CAMPUS_DEFAULT_COORDS.label);
        setShowMapPicker(true);
        setHelperMsg('Location permission declined — defaulted to JECRC University, Jaipur.');
        setLocLoading(false);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleGenerateMeetLink = async () => {
    setHelperMsg('');
    setMeetLoading(true);
    try {
      let token = googleToken;
      if (!token) {
        const authRes = await signIn();
        if (!authRes?.ok || !authRes?.token) {
          setHelperMsg('Sign in with Google first to create a live Google Meet room.');
          setMeetLoading(false);
          return;
        }
        token = authRes.token;
      }
      const { meetingUri } = await createGoogleMeetSpace({ accessToken: token });
      setMeetUrl(meetingUri);
      setLocation(meetingUri);
      setHelperMsg(`Live Google Meet ready: ${meetingUri}`);
    } catch (err) {
      setHelperMsg(err?.message || 'Could not create Google Meet room. Click Continue with Google.');
    } finally {
      setMeetLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      id: `evt_${Date.now()}`,
      title: title.trim(),
      date,
      time,
      location: location.trim() || 'Online / Remote',
      lat: coords?.lat || null,
      lng: coords?.lng || null,
      meetUrl: meetUrl || (/meet\.google\.com/i.test(location) ? location.trim() : null),
      description: description.trim(),
      rsvp: { going: [], maybe: [], decline: [] },
    };

    const callback = onSubmit || onCreateEvent;
    callback?.(payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-sans">
      <div className="w-full max-w-lg max-h-[92vh] bg-white dark:bg-[#111b21] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#d1d7db]/80 dark:border-[#2a3942]/80 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400">
            <Calendar className="w-5 h-5" />
            <h3 className="text-[16px] font-bold text-[#111b21] dark:text-white">
              Create an Event
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto">
          <div>
            <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
              Event Name *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Project Sprint Demo, Tech Sync..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-purple-500 focus:bg-white dark:focus:bg-[#111b21] text-[14px] text-[#111b21] dark:text-white focus:outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-purple-500 text-[13px] text-[#111b21] dark:text-white focus:outline-none font-numeric"
              />
            </div>
            <div>
              <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
                Time
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-purple-500 text-[13px] text-[#111b21] dark:text-white focus:outline-none font-numeric"
              />
            </div>
          </div>

          {/* Enhanced Location Field + Maps JS / Roads / Google Meet Quick Pills */}
          <div className="space-y-2">
            <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider">
              Location (Maps & Meet)
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8696a0]" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Google Meet / Room 302 / JECRC University, Jaipur"
                className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-purple-500 text-[13.5px] text-[#111b21] dark:text-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!coords) setCoords({ lat: CAMPUS_DEFAULT_COORDS.lat, lng: CAMPUS_DEFAULT_COORDS.lng });
                  setShowMapPicker((v) => !v);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer border transition-colors ${
                  showMapPicker
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-[#f0f2f5] dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] border-black/10 dark:border-white/10 hover:border-purple-500'
                }`}
              >
                <MapIcon className="w-3 h-3" />
                <span>Pick on Google Map</span>
              </button>

              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={locLoading}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#f0f2f5] dark:bg-[#202c33] text-[#00a884] border border-black/10 dark:border-white/10 hover:border-[#00a884] flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                {locLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                <span>Use Current Location</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateMeetLink}
                disabled={meetLoading}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                {meetLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Video className="w-3 h-3" />}
                <span>Generate Google Meet Link</span>
              </button>
            </div>

            {helperMsg && (
              <p className="text-[11px] font-medium text-[#00a884] dark:text-emerald-400 px-1">
                {helperMsg}
              </p>
            )}

            {showMapPicker && (
              <div className="p-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-black/10 dark:border-white/10 space-y-2 animate-fadeIn">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8696a0]" />
                    <input
                      type="text"
                      value={venueQuery}
                      onChange={(e) => setVenueQuery(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!venueQuery.trim()) return;
                          setSearchingVenue(true);
                          const found = await searchVenueLocation(venueQuery);
                          setSearchingVenue(false);
                          if (found) {
                            setCoords({ lat: found.lat, lng: found.lng });
                            setLocation(found.label);
                            setHelperMsg(`Pinned: ${found.label}`);
                          } else {
                            setHelperMsg('No exact venue match — click on the map or pick a campus preset.');
                          }
                        }
                      }}
                      placeholder="Search venue (e.g. JECRC University, Jaipur)..."
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111b21] text-[12px] text-[#111b21] dark:text-white border border-black/10 dark:border-white/10 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={searchingVenue || !venueQuery.trim()}
                    onClick={async () => {
                      setSearchingVenue(true);
                      const found = await searchVenueLocation(venueQuery);
                      setSearchingVenue(false);
                      if (found) {
                        setCoords({ lat: found.lat, lng: found.lng });
                        setLocation(found.label);
                        setHelperMsg(`Pinned: ${found.label}`);
                      } else {
                        setHelperMsg('No exact venue match — click on the map or pick a campus preset.');
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {searchingVenue ? '...' : 'Find'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {CAMPUS_PRESET_PINS.map((pin) => (
                    <button
                      key={pin.label}
                      type="button"
                      onClick={() => {
                        setCoords({ lat: pin.lat, lng: pin.lng });
                        setLocation(pin.label);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111b21] border border-black/10 dark:border-white/10 text-[10.5px] font-medium text-[#111b21] dark:text-[#e9edef] hover:border-purple-500 cursor-pointer"
                    >
                      {pin.label}
                    </button>
                  ))}
                </div>
                <InteractiveMapView
                  interactive
                  lat={coords?.lat || CAMPUS_DEFAULT_COORDS.lat}
                  lng={coords?.lng || CAMPUS_DEFAULT_COORDS.lng}
                  label={location || CAMPUS_DEFAULT_COORDS.label}
                  heightClass="h-40"
                  onPickCoordinates={async (newLat, newLng) => {
                    const snapped = await snapToNearestRoad(newLat, newLng);
                    setCoords({ lat: snapped.lat, lng: snapped.lng });
                    setLocation(snapped.snappedAddress);
                  }}
                />
                {coords && (
                  <p className="text-[10.5px] font-numeric text-[#667781] dark:text-[#8696a0]">
                    Pinned coordinates: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda or notes for participants..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] border border-transparent focus:border-purple-500 text-[13px] text-[#111b21] dark:text-white focus:outline-none"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200/80 dark:border-white/5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[13px] text-[#8696a0] hover:text-[#111b21] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-95 text-white font-bold text-[13px] shadow-md shadow-purple-600/25 disabled:opacity-40 cursor-pointer transition-all"
            >
              Share Event
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
