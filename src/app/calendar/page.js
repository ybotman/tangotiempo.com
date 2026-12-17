// app/calendar/page.js

'use client'; 
import Head from 'next/head';
import React, { useEffect, useState, useContext } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import rrulePlugin from '@fullcalendar/rrule';
import { ButtonGroup, IconButton } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import TodayIcon from '@mui/icons-material/Today';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import ListIcon from '@mui/icons-material/List';
import MapIcon from '@mui/icons-material/Map';

import SiteMenuBar from '@/components/UI/SiteMenuBar';
import { useCalendarPage } from '@/hooks/useCalendarPage';
import CalendarSubMenu from '@/components/UI/CalendarSubMenu';
import CreateEventDetailModal from '@/components/Modals/CreateEvents/CreateEventDetailModal';
import ViewEventDetailModal from '@/components/Modals/ViewEvents/ViewEventDetailModal.js';
import SpotlightOnlyModal from '@/components/Modals/ViewEvents/SpotlightOnlyModal';
import ViewAIEventDetails from '@/components/Modals/ViewEvents/ViewAIEventDetails';
import CategoryCircles from '@/components/UI/CategoryCircles';
import NoEventsAlert from '@/components/UI/NoEventsAlert';
import { useGeoLocation } from '@/contexts/GeoLocationContext';
import { AuthContext } from '@/contexts/AuthContext';
import { RoleContext } from '@/contexts/RoleContext';
import { listOfAllRoles } from '@/utils/masterData';
import WelcomeModal from '@/components/Modals/Welcome/WelcomeModal'; // TIEMPO-329: Welcome modal
// TIEMPO-440: MapCenterOnboardingModal removed; onboarding now reuses MapCenterModal via openMapCenterModal()
import { wasWelcomeShown } from '@/utils/visitorTracking'; // TIEMPO-329: Visitor tracking

const CalendarPage = () => {
  <Head>
    <title>Tango Tiempo - A national Tango Events Calendar </title>
    <meta
      name="description"
      content="Browse and find upcoming tango events in your region. Updated regularly with new listings."
    />
    <meta name="keywords" content="tango, tango events, local tango calendar, tango festivals" />
    <meta name="robots" content="index, follow" />
    <meta property="og:title" content="Tango Tiempo - Find Local Tango Events" />
    <meta property="og:description" content="Browse and find upcoming tango events in your region." />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://www.tangotiempo.com" />
  </Head>;

  // State to track if we've auto-opened the map
  const [hasAutoOpenedMap, setHasAutoOpenedMap] = useState(false);

  // TIEMPO-329: Welcome modal state
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);

  // Get GeoLocation context for auto-opening map and onboarding
  const {
    openLocationSettings,
    openMapCenterModal,
    needsOnboarding,
    isInitialized: geoInitialized,
    currentLocation
  } = useGeoLocation();

  // Get auth context to check if user is logged in
  const { user } = useContext(AuthContext);

  // Regions data is now handled by useCalendarPage
  const {
    menuAnchor,
    menuItems,
    categories,
    clickedDate,
    handleMenuAction,
    handleMenuClose,
    activeCategories,
    handleCategoryChange,
    calendarRef,
    isCreateModalOpen,
    setCreateModalOpen,
    isViewDetailModalOpen,
    setViewDetailModalOpen,
    // TIEMPO-433: Spotlight-only modal for Spotlighter role
    isSpotlightOnlyModalOpen,
    setSpotlightOnlyModalOpen,
    selectedEventDetails,
    handleDatesSet,
    handlePrev,
    handleNext,
    handleToday,
    handleDateClick,
    handleEventClick,
    coloredFilteredEvents: allColoredEvents,
    refreshEvents,
    // datesSet,
    handleEventUpdated,
    isEditMode,
    eventToEdit,
    searchTerm,
    setSearchTerm,
    includeAIEvents,
    setIncludeAIEvents,
    isAIDetailModalOpen,
    setAIDetailModalOpen,
    selectedAIEventDetails,
    noLocationSelected,
    eventsLoading,
    // TIEMPO-362: Pending occurrence action from submenu
    pendingOccurrenceAction,
  } = useCalendarPage({ view: 'main' });

  // TIEMPO-408 T2: Local tab excludes forBeginners=true events — they live
  // exclusively on /beginner. Boston and other callers keep all events.
  const coloredFilteredEvents = allColoredEvents.filter(
    (e) => !e?.extendedProps?.forBeginners
  );

  // Get selected role from context
  const { selectedRole } = useContext(RoleContext);

  // Function to determine the initial view based on screen size
  const getInitialView = () => {
    return window.innerWidth >= 768 ? 'dayGrid8Week' : 'list21Days';
  };

  // TIEMPO-425: Anchor initial view to LOCAL today, not UTC today.
  // FullCalendar runs timeZone="UTC", so after 8pm EDT (UTC midnight rollover)
  // its default "today" is tomorrow local-time and the list-21-day view
  // starts beyond tonight's events.
  const getInitialDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // TIEMPO-246: Generate placeholder events without Date() conversions
  const generatePlaceholderEvents = (startDate, endDate) => {
    const placeholders = [];
    
    // Determine placeholder text based on user role
    const canAddEvents = selectedRole === listOfAllRoles.REGIONAL_ORGANIZER || 
                        selectedRole === listOfAllRoles.REGIONAL_ADMIN ||
                        selectedRole === listOfAllRoles.SYSTEM_ADMIN ||
                        selectedRole === listOfAllRoles.SUPER_ADMIN;
    
    const placeholderText = canAddEvents ? 'Click to add event' : 'No events';
    
    // String-based date manipulation to avoid timezone conversions
    let currentDateStr = startDate.split('T')[0]; // Get YYYY-MM-DD part
    const endDateStr = endDate.split('T')[0];
    
    while (currentDateStr <= endDateStr) {
      placeholders.push({
        id: `placeholder-${currentDateStr}`,
        title: placeholderText, // Role-based text
        start: `${currentDateStr}T00:00:00`, // ISO string without timezone
        allDay: true,
        display: 'list-item', // Make it visible in list view
        classNames: ['fc-placeholder-event'],
        extendedProps: {
          isPlaceholder: true
        }
      });
      
      // TIEMPO-246: Increment date using pure string manipulation
      const [year, month, day] = currentDateStr.split('-').map(Number);
      let nextDay = day + 1;
      let nextMonth = month;
      let nextYear = year;
      
      // Handle month rollover
      const daysInMonth = [31, (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0) ? 29 : 28, 
                          31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (nextDay > daysInMonth[month - 1]) {
        nextDay = 1;
        nextMonth++;
        if (nextMonth > 12) {
          nextMonth = 1;
          nextYear++;
        }
      }
      
      currentDateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
    }
    
    return placeholders;
  };

  // TIEMPO-252: Format venue time for calendar display WITH timezone
  // eslint-disable-next-line no-unused-vars
  const formatVenueTimeForCalendar = (startStr, endStr, abbr) => {
    // Parse venue time string (format: "2025-07-07T19:00:00")
    const formatVenueTime = (timeStr) => {
      if (!timeStr) return '';
      const [, timePart] = timeStr.split('T');
      const [hour, minute] = timePart.split(':');
      const hourNum = parseInt(hour, 10);
      const displayHour = hourNum === 0 ? 12 : hourNum > 12 ? hourNum - 12 : hourNum;
      const suffix = hourNum >= 12 ? 'p' : 'a';
      return `${displayHour}:${minute}${suffix}`;
    };
    
    const startTime = formatVenueTime(startStr);
    const endTime = formatVenueTime(endStr);

    // TIEMPO-316: Removed timezone abbreviation from calendar display
    const endTimeWithTz = endTime;

    return {
      startTime: startTime,
      endTime: endTimeWithTz
    };
  };

  // Format time display without AM/PM for monthly view
  const formatTimeForMonthly = (start, end) => {
    const formatTime = (date) => {
      if (!date) return '';
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
      const suffix = hours >= 12 ? 'p' : 'a';
      return `${displayHours}:${minutes.toString().padStart(2, '0')}${suffix}`;
    };
    
    const startTime = formatTime(start);
    const endTime = end ? formatTime(end) : '';
    return { startTime, endTime };
  };

  // Format time display with p/a suffix for list view
  const formatTimeForListView = (start, end) => {
    const formatTime = (date) => {
      if (!date) return '';
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
      const suffix = hours >= 12 ? 'p' : 'a';
      return `${displayHours}:${minutes.toString().padStart(2, '0')}${suffix}`;
    };
    
    const startTime = formatTime(start);
    const endTime = end ? formatTime(end) : '';
    return { startTime, endTime };
  };

  // TIEMPO-362: Helper to find occurrence override for current date/time
  const getOccurrenceOverride = (event) => {
    const instanceOverrides = event.extendedProps?.instanceOverrides;

    if (!instanceOverrides || instanceOverrides.length === 0) return null;

    // Get the occurrence datetime from event.start
    const occurrenceDate = event.start;
    if (!occurrenceDate) return null;

    // Convert to ISO string for comparison (full timestamp)
    const occurrenceISO = occurrenceDate.toISOString();

    // Also get local date/time components for fallback matching
    // This handles timezone mismatches between how instanceKey was saved vs how FullCalendar renders
    const localYear = occurrenceDate.getFullYear();
    const localMonth = String(occurrenceDate.getMonth() + 1).padStart(2, '0');
    const localDay = String(occurrenceDate.getDate()).padStart(2, '0');
    const localHours = String(occurrenceDate.getHours()).padStart(2, '0');
    const localMinutes = String(occurrenceDate.getMinutes()).padStart(2, '0');
    const localDateStr = `${localYear}-${localMonth}-${localDay}`;
    const localTimeStr = `${localHours}:${localMinutes}`;

    // Try exact ISO match first
    let override = instanceOverrides.find(ov => ov.instanceKey === occurrenceISO);

    // Fallback: match by local date and time (handles timezone storage issues)
    if (!override) {
      override = instanceOverrides.find(ov => {
        if (!ov.instanceKey) return false;
        const ovDate = new Date(ov.instanceKey);
        // Compare using LOCAL date and time (same timezone as browser)
        const ovLocalYear = ovDate.getFullYear();
        const ovLocalMonth = String(ovDate.getMonth() + 1).padStart(2, '0');
        const ovLocalDay = String(ovDate.getDate()).padStart(2, '0');
        const ovLocalHours = String(ovDate.getHours()).padStart(2, '0');
        const ovLocalMinutes = String(ovDate.getMinutes()).padStart(2, '0');
        const ovLocalDateStr = `${ovLocalYear}-${ovLocalMonth}-${ovLocalDay}`;
        const ovLocalTimeStr = `${ovLocalHours}:${ovLocalMinutes}`;
        return ovLocalDateStr === localDateStr && ovLocalTimeStr === localTimeStr;
      });
    }

    // Last fallback: match by date only (for single daily occurrences)
    if (!override) {
      override = instanceOverrides.find(ov => {
        if (!ov.instanceKey) return false;
        const ovDate = new Date(ov.instanceKey);
        const ovLocalYear = ovDate.getFullYear();
        const ovLocalMonth = String(ovDate.getMonth() + 1).padStart(2, '0');
        const ovLocalDay = String(ovDate.getDate()).padStart(2, '0');
        const ovLocalDateStr = `${ovLocalYear}-${ovLocalMonth}-${ovLocalDay}`;
        return ovLocalDateStr === localDateStr;
      });
    }

    return override || null;
  };

  // TIEMPO-362: Helper to extract display data from override patch (handles both legacy and new formats)
  // TIEMPO-388: Also supports direct event.features for non-repeating events
  const getOverrideDisplayData = (override) => {
    if (!override?.patch) return null;
    const patch = override.patch;

    // Check for canceled status (new or legacy format)
    const isCanceled = patch.isCanceled || override.overrideType === 'cancel';
    const cancelReason = patch.cancelReason || '';

    // Build features array from new format or legacy format
    let features = [];

    // TIEMPO-439: Read patch.spotlights (SL flow) OR patch.features (RO flow).
    // Both shapes carry the same { type, name } objects; SL writes to spotlights,
    // RO writes to features. Whichever exists wins.
    if (patch.spotlights && Array.isArray(patch.spotlights)) {
      features = patch.spotlights;
    } else if (patch.features && Array.isArray(patch.features)) {
      features = patch.features;
    } else {
      // Legacy single-feature format: patch.featureType, patch.featureName
      if (patch.featureType && patch.featureName) {
        features.push({ type: patch.featureType, name: patch.featureName });
      }
      // Legacy individual fields
      if (patch.djName) features.push({ type: 'dj', name: patch.djName });
      if (patch.orchestraName) features.push({ type: 'orchestra', name: patch.orchestraName });
      if (patch.instructorName) features.push({ type: 'instructor', name: patch.instructorName });
      if (patch.performerName) features.push({ type: 'performer', name: patch.performerName });
      if (patch.isLive) features.push({ type: 'live', name: 'LIVE' });
    }

    // Extract by type for easy access
    const dj = features.find(f => f.type === 'dj');
    const orchestra = features.find(f => f.type === 'orchestra');
    const instructor = features.find(f => f.type === 'instructor');
    const performer = features.find(f => f.type === 'performer');
    const live = features.find(f => f.type === 'live');
    const notes = features.filter(f => f.type === 'note');

    return {
      isCanceled,
      cancelReason,
      features,
      dj,
      orchestra,
      instructor,
      performer,
      live,
      notes,
      hasAnyFeature: features.length > 0 || isCanceled
    };
  };

  // TIEMPO-388: Helper to get features for non-repeating events (direct event.features array)
  const getEventFeatureData = (event) => {
    // TIEMPO-445: use length check — [] is truthy, so plain || would swallow a populated spotlights array
    const rawF = event.extendedProps?.features;
    const rawS = event.extendedProps?.spotlights;
    const features = (rawF?.length ? rawF : rawS);
    if (!features || !Array.isArray(features) || features.length === 0) return null;

    // Check for canceled in features
    const canceledFeature = features.find(f => f.type === 'canceled');
    const isCanceled = !!canceledFeature;
    const cancelReason = canceledFeature?.name || '';

    // Extract by type for easy access
    const dj = features.find(f => f.type === 'dj');
    const orchestra = features.find(f => f.type === 'orchestra');
    const instructor = features.find(f => f.type === 'instructor');
    const performer = features.find(f => f.type === 'performer');
    const live = features.find(f => f.type === 'live');
    const notes = features.filter(f => f.type === 'note');

    return {
      isCanceled,
      cancelReason,
      features: features.filter(f => f.type !== 'canceled'), // Exclude canceled from display features
      dj,
      orchestra,
      instructor,
      performer,
      live,
      notes,
      hasAnyFeature: features.length > 0
    };
  };

  // TIEMPO-388: Unified helper to get feature data from either source
  const getFeatureData = (event) => {
    // First try occurrence override (for repeating events)
    const override = getOccurrenceOverride(event);
    if (override?.patch) {
      return getOverrideDisplayData(override);
    }
    // Then try direct event features (for non-repeating events)
    return getEventFeatureData(event);
  };

  // Custom event content renderer with category circles
  const renderEventContent = (eventInfo) => {
    const { event } = eventInfo;
    const isMonthlyView = eventInfo.view.type === 'dayGridMonth' || eventInfo.view.type === 'dayGrid8Week';
    
    // Handle placeholder events specially
    if (event.extendedProps?.isPlaceholder) {
      // For list view placeholders, show role-based text
      if (eventInfo.view.type === 'list21Days' || eventInfo.view.type === 'listMonth') {
        // Determine text based on user role
        const canAddEvents = selectedRole === listOfAllRoles.REGIONAL_ORGANIZER || 
                            selectedRole === listOfAllRoles.REGIONAL_ADMIN ||
                            selectedRole === listOfAllRoles.SYSTEM_ADMIN ||
                            selectedRole === listOfAllRoles.SUPER_ADMIN;
        
        const displayText = canAddEvents ? 'Click to add event' : 'No events';
        
        return (
          <div style={{
            padding: '8px 16px',
            width: '100%',
            textAlign: 'center',
            fontSize: '0.9rem'
          }}>
            <span style={{ opacity: 0.6 }}>{displayText}</span>
          </div>
        );
      }
      // Hide placeholders in other views
      return null;
    }
    
    // Check if this is an AI-discovered event
    const isAIDiscovered = event.extendedProps?.isDiscovered === true;
    
    // Check if this event is canceled
    const isCanceled = event.extendedProps?.isCanceled === true;
    
    // Get organizer short names (owner + alternate if exists)
    const ownerShort = event.extendedProps?.ownerOrganizerShortName ||
                       event.extendedProps?.ownerOrganizerName?.substring(0, 8) ||
                       '';
    const alternateShort = event.extendedProps?.alternateOrganizerShortName ||
                           event.extendedProps?.alternateOrganizerName?.substring(0, 8) ||
                           '';
    // Hosting organizer (alternateOrg) overrides Owner on display
    const organizerShort = alternateShort || ownerShort;
    const eventShortTitle = event.extendedProps?.shortTitle ||
                           event.title?.substring(0, 15) ||
                           '';
    
    if (isMonthlyView) {
      // Monthly view: time + categories on same line, title below
      // TIEMPO-252: Use venue display times if available
      
      // Debug: Check what venue data we have
      if (event.title?.includes('Practica') || event.extendedProps?.shortTitle?.includes('VIDA')) {
        // TIEMPO-276: Security cleanup - removed venue data logging
      }
      
      const { startTime, endTime } = event.extendedProps?.venueStartDisplay 
        ? formatVenueTimeForCalendar(event.extendedProps.venueStartDisplay, event.extendedProps.venueEndDisplay, event.extendedProps.venueAbbr)
        : formatTimeForMonthly(event.start, event.end);
      
      return (
        <div style={{ 
          padding: '2px', 
          overflow: 'hidden',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start'
        }}>
          {isAIDiscovered ? (
            <>
              {/* BOT-Curated Row 1: Robot + Category bubble + Title (bold) */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                marginBottom: '1px'
              }}>
                <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ color: '#C00', fontSize: '0.8rem' }}>🤖</span>
                  <span style={{ position: 'absolute', top: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.35rem', fontWeight: 'bold', color: '#fff', background: '#C00', borderRadius: '2px', padding: '0 2px', lineHeight: 1.2 }}>AI</span>
                </span>
                <CategoryCircles eventProps={{...event.extendedProps, categorySecond: null, categoryThird: null}} />
                <div style={{
                  fontSize: '0.7rem',
                  fontWeight: 'normal',
                  color: '#666',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  flex: 1
                }}>
                  {event.title}
                </div>
              </div>
              {/* BOT-Curated Row 2: AI label + time + venue */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '0.6rem',
                color: '#777'
              }}>
                <span style={{ fontStyle: 'italic', color: '#999' }}>AI-found</span>
                {(event.extendedProps?.venueName || event.extendedProps?.venueCityName) && (
                  <span>· {event.extendedProps.venueName || event.extendedProps.venueCityName}</span>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Regular Events Row 1: Time (or ⚠️ if canceled), categories, organizer, shortTitle */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
                marginBottom: '1px'
              }}>
                {/* TIEMPO-388: Show ⚠️ alert icon instead of time for canceled events */}
                {isCanceled || getFeatureData(event)?.isCanceled ? (
                  <span style={{ fontSize: '0.9rem', flexShrink: 0 }}>⚠️</span>
                ) : startTime && (
                  <div style={{
                    fontSize: '0.8rem',
                    lineHeight: '1.0',
                    flexShrink: 0
                  }}>
                    <span style={{ fontWeight: 'bold' }}>{startTime}</span>
                    {endTime && `-`}<span style={{ fontSize: '0.75rem', fontWeight: 'normal' }}>{endTime}</span>
                  </div>
                )}
                {/* Hide category bubbles for canceled events */}
                {!(isCanceled || getFeatureData(event)?.isCanceled) && (
                  <CategoryCircles eventProps={event.extendedProps} />
                )}
                {eventShortTitle && (
                  <>
                    <div style={{
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      color: '#333',
                      overflow: 'visible',
                      whiteSpace: 'nowrap',
                      flexShrink: 1,
                      lineHeight: '1.0',
                      textDecoration: isCanceled ? 'line-through' : 'none'
                    }}>
                      {eventShortTitle}
                    </div>
                    {organizerShort && (
                      <>
                        <span style={{ fontSize: '0.75rem', color: '#666' }}> | </span>
                        <div style={{
                          fontSize: '0.75rem',
                          fontWeight: 'normal',
                          color: '#666',
                          overflow: 'visible',
                          whiteSpace: 'nowrap',
                          flexShrink: 1,
                          lineHeight: '1.0',
                          textDecoration: isCanceled ? 'line-through' : 'none'
                        }}>
                          {organizerShort}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              {/* Regular Events Row 2: Full title + appended feature badges */}
              {/* TIEMPO-388: Now supports both override features (repeating) and direct features (non-repeating) */}
              {(() => {
                const featureData = getFeatureData(event);

                // Build feature badges
                const badges = [];

                // TIEMPO-388: Canceled badge - inverted style, "TODAY:" prefix
                if (featureData?.isCanceled) {
                  badges.push(
                    <span key="canceled" style={{
                      fontSize: '0.6rem',
                      fontWeight: 'bold',
                      color: '#fff',
                      backgroundColor: '#d32f2f',
                      padding: '1px 4px',
                      borderRadius: '2px',
                      marginLeft: '4px',
                      whiteSpace: 'nowrap'
                    }}>
                      TODAY Canceled{featureData.cancelReason ? ` ${featureData.cancelReason}` : ''}
                    </span>
                  );
                }

                // TIEMPO-439: Cancel supersedes all (handled above as the only badge).
                // Otherwise render in order: DJ → Performer → Teacher.
                // Note is intentionally NOT rendered on calendar tiles (lives in description / View modal).
                // Practica/Class hide rule removed for parity with Boston route.
                if (featureData && !featureData.isCanceled) {
                  // 1. DJ
                  if (featureData.dj) {
                    badges.push(
                      <span key="dj" style={{
                        fontSize: '0.6rem',
                        fontWeight: 'bold',
                        color: '#1976d2',
                        backgroundColor: 'transparent',
                        padding: '1px 4px',
                        marginLeft: '4px',
                        whiteSpace: 'nowrap'
                      }}>
                        DJ: {featureData.dj.name}
                      </span>
                    );
                  }
                  // 2. Performer
                  if (featureData.performer) {
                    badges.push(
                      <span key="performer" style={{
                        fontSize: '0.6rem',
                        fontWeight: 'bold',
                        color: '#c2185b',
                        backgroundColor: 'transparent',
                        padding: '1px 4px',
                        marginLeft: '4px',
                        whiteSpace: 'nowrap'
                      }}>
                        Perf: {featureData.performer.name}
                      </span>
                    );
                  }
                  // 3. Teacher (Instructor)
                  if (featureData.instructor) {
                    badges.push(
                      <span key="instructor" style={{
                        fontSize: '0.6rem',
                        fontWeight: 'bold',
                        color: '#7b1fa2',
                        backgroundColor: 'transparent',
                        padding: '1px 4px',
                        marginLeft: '4px',
                        whiteSpace: 'nowrap'
                      }}>
                        Inst: {featureData.instructor.name}
                      </span>
                    );
                  }
                  // Orchestra: rendered below as its own row.
                }

                // Orchestra as separate inverted row when present + not canceled.
                const hasOrchestra = featureData?.orchestra && !featureData?.isCanceled;
                const hasNotes = featureData?.notes?.length > 0 && !featureData?.isCanceled;

                return (
                  <>
                    {/* Row 2: For canceled - just badge (no title, no strikethrough). Otherwise badges + title */}
                    <div style={{
                      fontSize: '0.65rem',
                      fontWeight: 'normal',
                      lineHeight: '1.1',
                      flex: (hasOrchestra || hasNotes) ? 0 : 1,
                      color: '#555',
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '2px'
                    }}>
                      {/* Repeating icon FIRST */}
                      {event.extendedProps?.isRecurring && <span>🔄 </span>}
                      {/* Then spotlight badges */}
                      {badges}
                      {/* Full title - strikethrough if canceled */}
                      <span style={{
                        textDecoration: (isCanceled || featureData?.isCanceled) ? 'line-through' : 'none'
                      }}>
                        {event.title}
                      </span>
                    </div>
                    {/* Row 2b: Special Notes */}
                    {hasNotes && featureData.notes.map((n, i) => (
                      <div key={`note-${i}`} style={{
                        fontSize: '0.6rem',
                        fontStyle: 'italic',
                        color: '#555',
                        lineHeight: '1.1',
                        marginTop: '1px',
                        paddingLeft: '2px'
                      }}>
                        📝 {n.name}
                      </div>
                    ))}
                    {/* Row 3: Orchestra - inverted style */}
                    {hasOrchestra && (
                      <div style={{
                        fontSize: '0.65rem',
                        fontWeight: 'bold',
                        lineHeight: '1.1',
                        color: '#fff',
                        backgroundColor: '#2e7d32',
                        padding: '1px 4px',
                        borderRadius: '2px',
                        marginTop: '1px'
                      }}>
                        LIVE! Orch: {featureData.orchestra.name}
                      </div>
                    )}
                  </>
                );
              })()}
            </>
          )}

          {/* Row 3/4: Featured image for isFeatured events */}
          {event.extendedProps?.isFeatured && event.extendedProps?.featuredImage && (
            <div style={{
              marginTop: '2px',
              display: 'flex',
              justifyContent: 'center'
            }}>
              <img
                src={event.extendedProps.featuredImage}
                alt=""
                style={{
                  maxWidth: '100%',
                  maxHeight: '30px',
                  objectFit: 'contain',
                  borderRadius: '2px'
                }}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>
          )}
        </div>
      );
    } else {
      // List view: time and categories on top line, title on second line
      // TIEMPO-252: Use venue display times if available
      const { startTime, endTime } = event.extendedProps?.venueStartDisplay
        ? formatVenueTimeForCalendar(event.extendedProps.venueStartDisplay, event.extendedProps.venueEndDisplay, event.extendedProps.venueAbbr)
        : formatTimeForListView(event.start, event.end);
      
      return (
        <div style={{ 
          padding: '4px 2px', 
          overflow: 'hidden',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px'
        }}>
          {isAIDiscovered ? (
            <>
              {/* BOT-Curated Row 1: Robot + Category bubble + Title (bold) */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ color: '#C00', fontSize: '0.9rem' }}>🤖</span>
                  <span style={{ position: 'absolute', top: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.4rem', fontWeight: 'bold', color: '#fff', background: '#C00', borderRadius: '2px', padding: '0 2px', lineHeight: 1.2 }}>AI</span>
                </span>
                <CategoryCircles eventProps={{...event.extendedProps, categorySecond: null, categoryThird: null}} />
                <div style={{
                  fontSize: '0.8rem',
                  fontWeight: 'normal',
                  color: '#666',
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  flex: 1
                }}>
                  {event.title}
                </div>
              </div>
              {/* BOT-Curated Row 2: AI label + time + venue */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.7rem',
                color: '#777'
              }}>
                <span style={{ fontStyle: 'italic', color: '#999' }}>AI-found</span>
                {(event.extendedProps?.venueName || event.extendedProps?.venueCityName) && (
                  <span>· {event.extendedProps.venueName || event.extendedProps.venueCityName}</span>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Regular Events Row 1: Time (or ⚠️ if canceled), categories, organizer, shortTitle */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                {/* TIEMPO-388: Show ⚠️ alert icon instead of time for canceled events */}
                {isCanceled || getFeatureData(event)?.isCanceled ? (
                  <span style={{ fontSize: '1rem', flexShrink: 0 }}>⚠️</span>
                ) : startTime && (
                  <div style={{
                    fontSize: '0.9rem',
                    lineHeight: '1.2',
                    flexShrink: 0
                  }}>
                    <span style={{ fontWeight: 'bold' }}>{startTime}</span>
                    {endTime && (
                      <>
                        <span> - </span>
                        <span style={{ fontWeight: 'normal' }}>{endTime}</span>
                      </>
                    )}
                  </div>
                )}
                {/* Hide category bubbles for canceled events */}
                {!(isCanceled || getFeatureData(event)?.isCanceled) && (
                  <CategoryCircles eventProps={event.extendedProps} />
                )}
                {eventShortTitle && (
                  <>
                    <div style={{
                      fontSize: '0.85rem',
                      fontWeight: 'bold',
                      color: '#333',
                      overflow: 'visible',
                      whiteSpace: 'nowrap',
                      flexShrink: 1,
                      lineHeight: '1.2',
                      textDecoration: isCanceled ? 'line-through' : 'none'
                    }}>
                      {eventShortTitle}
                    </div>
                    {organizerShort && (
                      <>
                        <span style={{ fontSize: '0.85rem', color: '#666' }}> | </span>
                        <div style={{
                          fontSize: '0.85rem',
                          fontWeight: 'normal',
                          color: '#666',
                          overflow: 'visible',
                          whiteSpace: 'nowrap',
                          flexShrink: 1,
                          lineHeight: '1.2',
                          textDecoration: isCanceled ? 'line-through' : 'none'
                        }}>
                          {organizerShort}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
              {/* Regular Events Row 2: Full title + appended feature badges */}
              {/* TIEMPO-388: Now supports both override features (repeating) and direct features (non-repeating) */}
              {(() => {
                const featureData = getFeatureData(event);

                // Build feature badges
                const badges = [];

                // TIEMPO-388: Canceled badge - inverted style, "TODAY:" prefix
                if (featureData?.isCanceled) {
                  badges.push(
                    <span key="canceled" style={{
                      fontSize: '0.65rem',
                      fontWeight: 'bold',
                      color: '#fff',
                      backgroundColor: '#d32f2f',
                      padding: '2px 6px',
                      borderRadius: '3px',
                      marginLeft: '6px',
                      whiteSpace: 'nowrap'
                    }}>
                      TODAY Canceled{featureData.cancelReason ? ` ${featureData.cancelReason}` : ''}
                    </span>
                  );
                }

                // TIEMPO-439: Cancel supersedes all (handled above as the only badge).
                // Otherwise render in order: DJ → Performer → Teacher.
                // Note is intentionally NOT rendered on calendar tiles.
                // Practica/Class hide rule removed for parity with Boston route.
                if (featureData && !featureData.isCanceled) {
                  // 1. DJ
                  if (featureData.dj) {
                    badges.push(
                      <span key="dj" style={{
                        fontSize: '0.65rem',
                        fontWeight: 'bold',
                        color: '#1976d2',
                        backgroundColor: 'transparent',
                        padding: '2px 6px',
                        marginLeft: '6px',
                        whiteSpace: 'nowrap'
                      }}>
                        DJ: {featureData.dj.name}
                      </span>
                    );
                  }
                  // 2. Performer
                  if (featureData.performer) {
                    badges.push(
                      <span key="performer" style={{
                        fontSize: '0.65rem',
                        fontWeight: 'bold',
                        color: '#c2185b',
                        backgroundColor: 'transparent',
                        padding: '2px 6px',
                        marginLeft: '6px',
                        whiteSpace: 'nowrap'
                      }}>
                        Perf: {featureData.performer.name}
                      </span>
                    );
                  }
                  // 3. Teacher (Instructor)
                  if (featureData.instructor) {
                    badges.push(
                      <span key="instructor" style={{
                        fontSize: '0.65rem',
                        fontWeight: 'bold',
                        color: '#7b1fa2',
                        backgroundColor: 'transparent',
                        padding: '2px 6px',
                        marginLeft: '6px',
                        whiteSpace: 'nowrap'
                      }}>
                        Inst: {featureData.instructor.name}
                      </span>
                    );
                  }
                  // Orchestra: rendered below as its own row.
                }

                // Orchestra as separate inverted row when present + not canceled.
                const hasOrchestra = featureData?.orchestra && !featureData?.isCanceled;
                const hasNotes = featureData?.notes?.length > 0 && !featureData?.isCanceled;

                return (
                  <>
                    {/* Row 2: For canceled - just badge (no title, no strikethrough). Otherwise title + badges */}
                    <div style={{
                      fontSize: '0.7rem',
                      fontWeight: 'normal',
                      lineHeight: '1.2',
                      color: '#555',
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '2px'
                    }}>
                      {/* Repeating icon FIRST */}
                      {event.extendedProps?.isRecurring && <span>🔄 </span>}
                      {/* Then spotlight badges */}
                      {badges}
                      {/* Full title - strikethrough if canceled */}
                      <span style={{
                        textDecoration: (isCanceled || featureData?.isCanceled) ? 'line-through' : 'none'
                      }}>
                        {event.title}
                      </span>
                    </div>
                    {/* Row 2b: Special Notes */}
                    {hasNotes && featureData.notes.map((n, i) => (
                      <div key={`note-${i}`} style={{
                        fontSize: '0.65rem',
                        fontStyle: 'italic',
                        color: '#555',
                        lineHeight: '1.2',
                        marginTop: '1px',
                        paddingLeft: '2px'
                      }}>
                        📝 {n.name}
                      </div>
                    ))}
                    {/* Row 3: Orchestra - inverted style */}
                    {hasOrchestra && (
                      <div style={{
                        fontSize: '0.75rem',
                        fontWeight: 'bold',
                        lineHeight: '1.2',
                        color: '#fff',
                        backgroundColor: '#2e7d32',
                        padding: '2px 6px',
                        borderRadius: '3px',
                        marginTop: '2px'
                      }}>
                        LIVE! Orch: {featureData.orchestra.name}
                      </div>
                    )}
                  </>
                );
              })()}
            </>
          )}

          {/* Row 3/4: Featured image for isFeatured events */}
          {event.extendedProps?.isFeatured && event.extendedProps?.featuredImage && (
            <div style={{
              marginTop: '4px',
              display: 'flex',
              justifyContent: 'flex-start'
            }}>
              <img
                src={event.extendedProps.featuredImage}
                alt=""
                style={{
                  maxWidth: '120px',
                  maxHeight: '40px',
                  objectFit: 'contain',
                  borderRadius: '3px'
                }}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            </div>
          )}
        </div>
      );
    }
  };
  // State to track current view type
  const [currentViewType, setCurrentViewType] = useState(null);
  const [viewDateRange, setViewDateRange] = useState({ start: null, end: null });
  
  // Touch handling state
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);
  
  // Touch handlers
  const minSwipeDistance = 50;
  
  const onTouchStart = (e) => {
    // Don't interfere with calendar event clicks
    if (e.target.closest('.fc-event')) {
      return;
    }
    
    setTouchEnd(null);
    setTouchStart({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    });
  };
  
  const onTouchMove = (e) => {
    // Don't track if touch started on event
    if (!touchStart) return;
    
    setTouchEnd({
      x: e.targetTouches[0].clientX,
      y: e.targetTouches[0].clientY
    });
  };
  
  const onTouchEnd = (e) => {
    // Don't interfere with calendar event clicks
    if (e.target.closest('.fc-event')) {
      return;
    }
    
    if (!touchStart || !touchEnd) return;
    
    const distanceX = touchStart.x - touchEnd.x;
    const distanceY = touchStart.y - touchEnd.y;
    const isHorizontalSwipe = Math.abs(distanceX) > Math.abs(distanceY);
    const isLeftSwipe = distanceX > minSwipeDistance;
    const isRightSwipe = distanceX < -minSwipeDistance;
    
    // Only handle horizontal swipes, let vertical swipes pass through for scrolling
    if (isHorizontalSwipe && (isLeftSwipe || isRightSwipe)) {
      if (isLeftSwipe && calendarRef.current) {
        calendarRef.current.getApi().next();
      }
      if (isRightSwipe && calendarRef.current) {
        calendarRef.current.getApi().prev();
      }
    }
  };
  
  // Compute events with placeholders based on current view
  const eventsWithPlaceholders = (() => {
    if (currentViewType === 'list21Days' || currentViewType === 'listMonth') {
      if (viewDateRange.start && viewDateRange.end) {
        // Generate placeholders for the current view range
        // Convert Date objects to ISO strings for generatePlaceholderEvents
        const startStr = viewDateRange.start instanceof Date ? viewDateRange.start.toISOString() : viewDateRange.start;
        const endStr = viewDateRange.end instanceof Date ? viewDateRange.end.toISOString() : viewDateRange.end;
        const placeholders = generatePlaceholderEvents(startStr, endStr);

        // TIEMPO-386: Filter dates using string comparison, not Date objects
        // Handle both regular events (event.start) and recurring events (event.rrule.dtstart)
        const eventDates = new Set(
          coloredFilteredEvents.flatMap(event => {
            // For recurring events, get dtstart from rrule
            if (event.rrule?.dtstart) {
              const dtstart = event.rrule.dtstart;
              // dtstart could be a Date object or ISO string
              const dateStr = dtstart instanceof Date
                ? dtstart.toISOString().split('T')[0]
                : (typeof dtstart === 'string' ? dtstart.split('T')[0] : '');
              return dateStr ? [dateStr] : [];
            }
            // For regular events, extract date from start
            const startStr = (event.start || '').split('T')[0];
            return startStr ? [startStr] : [];
          })
        );

        const neededPlaceholders = placeholders.filter(placeholder => {
          // Extract date part from placeholder start
          const placeholderDateStr = (placeholder.start || '').split('T')[0];
          return !eventDates.has(placeholderDateStr);
        });

        // Combine with real events
        return [...coloredFilteredEvents, ...neededPlaceholders];
      }
    }
    // For other views or when date range not set, just use the real events
    return coloredFilteredEvents;
  })();

// TIEMPO-276: Security cleanup - removed logging
  useEffect(() => {
    let resizeTimer;
    const handleWindowResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!calendarRef.current) return;
        const calendarApi = calendarRef.current.getApi();
        const activeView = calendarApi.view.type;
        if (window.innerWidth >= 768) {
          if (activeView !== 'dayGrid8Week') {
            calendarApi.changeView('dayGrid8Week');
            setCurrentViewType('dayGrid8Week');
          }
        } else {
          if (activeView !== 'list21Days') {
            calendarApi.changeView('list21Days');
            setCurrentViewType('list21Days');
          }
        }
      }, 150);
    };

    window.addEventListener('resize', handleWindowResize);

    // Cleanup listener on component unmount
    return () => {
      window.removeEventListener('resize', handleWindowResize);
      clearTimeout(resizeTimer);
    };
  }, [calendarRef]); // Add calendarRef to the dependency array

  // TIEMPO-329: Show welcome modal on first page load (takes precedence over map auto-open)
  useEffect(() => {
    if (!wasWelcomeShown()) {
      // Delay slightly to ensure page is ready
      const timer = setTimeout(() => {
        setShowWelcomeModal(true);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, []);

  // TIEMPO-440: Logged-in users without a saved mapCenter — open the same
  // MapCenterModal everyone else uses (replaces the legacy
  // MapCenterOnboardingModal). saveToCloudDefault now clears
  // needsOnboarding on success so the modal won't re-open in a loop.
  useEffect(() => {
    if (needsOnboarding && user) {
      openMapCenterModal();
    }
  }, [needsOnboarding, user, openMapCenterModal]);

  // Auto-open location settings for LOGGED-IN users only if no location selected
  // TIEMPO-381: Wait for geoInitialized before making decision - prevents race condition
  // TIEMPO-388: Anonymous users are handled by WelcomeModal (tries browser geolocation first)
  useEffect(() => {
    if (geoInitialized && noLocationSelected && !hasAutoOpenedMap && wasWelcomeShown() && user) {
      // Small delay to ensure page is loaded
      const timer = setTimeout(() => {
        // Logged-in user: Open UserSettings to location preferences
        openLocationSettings('locationPrefs');
        setHasAutoOpenedMap(true);
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [geoInitialized, noLocationSelected, hasAutoOpenedMap, openLocationSettings, user]);

  return (
    <div style={{ width: '100%', maxWidth: '100vw', overflowX: 'hidden' }}>
      <SiteMenuBar
        activeCategories={activeCategories}
        handleCategoryChange={handleCategoryChange}
        categories={categories}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        showDiscovered={includeAIEvents}
        onDiscoveredToggle={() => setIncludeAIEvents(!includeAIEvents)}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          margin: '20px',
        }}
      >
        {/* Calendar Controls */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <ButtonGroup variant="outlined" aria-label="outlined button group">
            <IconButton onClick={handlePrev} title="Previous" data-testid="nav-prev">
              <ArrowBackIcon />
            </IconButton>
            <IconButton onClick={handleToday} title="Today" data-testid="nav-today">
              <TodayIcon />
            </IconButton>
            <IconButton onClick={handleNext} title="Next" data-testid="nav-next">
              <ArrowForwardIcon />
            </IconButton>
          </ButtonGroup>

          {/* Date Range Display - Month title removed for TIEMPO-288 */}
          <div
            style={{
              flex: 1,
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            {/* Month display removed - dates now show month abbreviations in cells */}
            <div style={{ fontSize: '0.75rem', color: '#888' }}>
            </div>
          </div>

          <ButtonGroup variant="outlined" aria-label="outlined button group">
            <IconButton onClick={() => {
              if (!calendarRef.current) return;
              calendarRef.current.getApi().changeView('dayGrid8Week');
              setCurrentViewType('dayGrid8Week');
            }} title="8 Week View" data-testid="view-8week">
              <CalendarMonthIcon />
            </IconButton>
            <IconButton onClick={() => {
              if (!calendarRef.current) return;
              const api = calendarRef.current.getApi();
              // BUGFIX: Force list view to start from local "today", not UTC "today"
              // When calendar is in UTC mode, we need to explicitly navigate to local date
              const today = new Date();
              const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
              // Navigate to today's date first, then switch view
              api.gotoDate(localToday);
              api.changeView('list21Days');
              setCurrentViewType('list21Days');
            }} title="List View" data-testid="view-list">
              <ListIcon />
            </IconButton>
          </ButtonGroup>
        </div>
      </div>

      {/* TIEMPO-457: removed noLocationSelected conditional render gate (audit Defect 2). FullCalendar mounts immediately; useEvents short-circuits its fetch when no location is set; default-location fallback chain is supplied by Providers.getInitialLocation. */}
      <div
        onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          style={{
            width: '100%',
            maxWidth: '100%',
            overflowX: 'hidden',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            position: 'relative',
          }}
        >
          {eventsLoading && (
            <div style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              padding: '20px 40px',
              borderRadius: '8px',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px'
            }}>
              <div style={{
                width: '40px',
                height: '40px',
                border: '3px solid #f3f3f3',
                borderTop: '3px solid #1976d2',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }}></div>
              <div style={{ 
                fontSize: '16px', 
                fontWeight: '500',
                color: '#333' 
              }}>
                Loading events...
              </div>
              <style dangerouslySetInnerHTML={{ __html: `
                @keyframes spin {
                  0% { transform: rotate(0deg); }
                  100% { transform: rotate(360deg); }
                }
              `}} />
            </div>
          )}

          {/* No Events Alert - Show when no events are found */}
          <NoEventsAlert
            events={coloredFilteredEvents}
            eventsLoading={eventsLoading}
            noLocationSelected={noLocationSelected}
            onOpenMapCenter={openMapCenterModal}
            currentLocation={currentLocation}
            sx={{ mx: 2 }}
          />

          <FullCalendar
          plugins={[dayGridPlugin, listPlugin, interactionPlugin, rrulePlugin]}
          // TIEMPO-239: CRITICAL - Set timezone to UTC to prevent browser conversion
          // This ensures events display in their venue timezone, not browser timezone
          timeZone="UTC"
          //        initialView="dayGridMonth"
          initialView={getInitialView()}
          initialDate={getInitialDate()}
          events={eventsWithPlaceholders}
          // Sort isDiscovered events after regular events, then by start time, then title
          eventOrder={(a, b) => {
            const aDiscovered = a.extendedProps?.isDiscovered ? 1 : 0;
            const bDiscovered = b.extendedProps?.isDiscovered ? 1 : 0;
            if (aDiscovered !== bDiscovered) return aDiscovered - bDiscovered;
            const aStart = a.start ? new Date(a.start).getTime() : 0;
            const bStart = b.start ? new Date(b.start).getTime() : 0;
            if (aStart !== bStart) return aStart - bStart;
            return (a.title || '').localeCompare(b.title || '');
          }}
          // TIEMPO-288: Custom date cell content with month abbreviations
          dayCellContent={(arg) => {
            // Apply to both month view and 8-week view
            if (arg.view.type !== 'dayGridMonth' && arg.view.type !== 'dayGrid8Week' && arg.view.type !== 'dayGrid') {
              return arg.dayNumberText;
            }

            const date = arg.date;
            // Use UTC methods to match calendar's UTC timezone setting
            const day = date.getUTCDate();
            const month = date.getUTCMonth();
            const monthAbbr = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
                              'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][month];
            const fullMonth = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
                              'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][month];

            // First day of month shows full month name in bold with clear highlight
            if (day === 1) {
              return (
                <div style={{
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                  padding: '4px 2px',
                  borderTop: '3px solid #1976d2',
                  backgroundColor: '#e3f2fd',
                  marginTop: '-3px',
                  marginLeft: '-2px',
                  marginRight: '-2px',
                  color: '#0d47a1'
                }}>
                  {fullMonth}-{day}
                </div>
              );
            }

            // Regular days show abbreviated month with smaller font for month
            return (
              <div style={{
                padding: '2px',
                display: 'flex',
                alignItems: 'baseline',
                gap: '1px'
              }}>
                <span style={{ fontSize: '0.7rem', color: '#666' }}>{monthAbbr}-</span>
                <span style={{ fontSize: '0.85rem' }}>{day}</span>
              </div>
            );
          }}
          datesSet={(dateInfo) => {
          handleDatesSet(dateInfo);
          // Track view type and date range
          if (calendarRef.current) {
            const view = calendarRef.current.getApi().view;
            setCurrentViewType(view.type);

            // BUGFIX: For list views, convert UTC dates to local dates
            // This ensures placeholder generation uses the same dates as the API call
            if (view.type.includes('list')) {
              // Convert UTC Date objects to local date strings
              const startDate = new Date(view.currentStart);
              const endDate = new Date(view.currentEnd);

              const localStartYear = startDate.getFullYear();
              const localStartMonth = startDate.getMonth();
              const localStartDay = startDate.getDate();

              const localEndYear = endDate.getFullYear();
              const localEndMonth = endDate.getMonth();
              const localEndDay = endDate.getDate();

              // Create ISO strings at local midnight
              const localStartStr = `${localStartYear}-${String(localStartMonth + 1).padStart(2, '0')}-${String(localStartDay).padStart(2, '0')}T00:00:00`;
              const localEndStr = `${localEndYear}-${String(localEndMonth + 1).padStart(2, '0')}-${String(localEndDay).padStart(2, '0')}T23:59:59`;

              setViewDateRange({ start: localStartStr, end: localEndStr });
            } else {
              // For month/grid views, use FullCalendar's dates as-is
              setViewDateRange({ start: view.currentStart, end: view.currentEnd });
            }
          }
        }}
        nextDayThreshold="06:00:00"
        eventClick={handleEventClick}
        dateClick={handleDateClick}
        eventContent={renderEventContent}
        eventDidMount={(eventInfo) => {
          // Handle placeholder events
          if (eventInfo.event.extendedProps.isPlaceholder) {
            // Style placeholder events to look like clickable day entries
            if (eventInfo.view.type === 'listMonth' || eventInfo.view.type === 'list' || eventInfo.view.type === 'list21Days') {
              // TIEMPO-386: Hide placeholder if this day has real events
              // FullCalendar list view structure: .fc-list-day has .fc-list-day-frame with events
              // Each event row is in tbody, grouped by day
              const row = eventInfo.el.closest('tr');
              if (row) {
                // Find all event rows in the same day section
                const tbody = row.closest('tbody');
                if (tbody) {
                  const allEvents = tbody.querySelectorAll('.fc-list-event');
                  const realEventsCount = Array.from(allEvents).filter(
                    el => !el.classList.contains('fc-placeholder-event') &&
                          !el.querySelector('.fc-placeholder-event')
                  ).length;

                  // If there are real events, hide this placeholder
                  if (realEventsCount > 0) {
                    eventInfo.el.style.display = 'none';
                    return; // Don't apply other styles
                  }
                }
              }

              // Style the placeholder to look like an empty day entry
              eventInfo.el.style.backgroundColor = '#f8f9fa';
              eventInfo.el.style.cursor = 'pointer';
              eventInfo.el.style.opacity = '0.7';
              eventInfo.el.style.fontStyle = 'italic';
              eventInfo.el.style.color = '#6c757d';
              
              // Add hover effect
              eventInfo.el.addEventListener('mouseenter', () => {
                eventInfo.el.style.backgroundColor = '#e9ecef';
                eventInfo.el.style.opacity = '1';
              });
              eventInfo.el.addEventListener('mouseleave', () => {
                eventInfo.el.style.backgroundColor = '#f8f9fa';
                eventInfo.el.style.opacity = '0.7';
              });
              
              // Hide the time for placeholder events
              const timeElement = eventInfo.el.querySelector('.fc-list-event-time');
              if (timeElement) {
                timeElement.style.display = 'none';
              }
              
              // Hide the dot/circle indicator
              const dotElement = eventInfo.el.querySelector('.fc-list-event-dot');
              if (dotElement) {
                dotElement.style.display = 'none';
              }
            } else {
              // Hide placeholders in non-list views
              eventInfo.el.style.display = 'none';
            }
          }
          
          // Remove background color for list view to avoid double category display
          if (!eventInfo.event.extendedProps.isPlaceholder && (eventInfo.view.type === 'listMonth' || eventInfo.view.type === 'list' || eventInfo.view.type === 'list21Days')) {
            eventInfo.el.style.backgroundColor = 'transparent';
            eventInfo.el.style.borderColor = '#ddd';
            
            // Hide the list view dot/circle indicator in the time column
            const dotElement = eventInfo.el.querySelector('.fc-list-event-dot');
            if (dotElement) {
              dotElement.style.display = 'none';
            }
            
            // Hide the default FullCalendar time display in list view
            const timeElement = eventInfo.el.querySelector('.fc-list-event-time');
            if (timeElement) {
              timeElement.style.display = 'none';
            }
            
            // Alternative: hide the entire time column border-left which contains the color indicator
            eventInfo.el.style.borderLeft = 'none';
          }
        }}
        ref={calendarRef}
        headerToolbar={false}
        scrollTime="17:00:00"
        // Modify the height to extend the calendar
        height="auto" // Adjust based on how much space you want the calendar to take
        // Extend the number of events shown in list view
        views={{
          list21Days: {
            type: 'list',
            duration: { days: 21 },
            buttonText: '3 Weeks',
            listDayFormat: { weekday: 'long', month: 'long', day: 'numeric' },
            dayMaxEvents: 'true',
          },
          listMonth: {
            dayMaxEvents: 'true', // Show all events without limiting
            listDayFormat: { weekday: 'long' }, // Customize the day formatting in list view
          },
          dayGridMonth: {
            titleFormat: { year: 'numeric', month: 'long' }, // Ensures title says "May 2025"
            eventMinHeight: 25, // Ensure enough height for title + category circles
            fixedWeekCount: false, // Allow variable number of weeks
            dayHeaderFormat: { weekday: 'short' }, // Keep day headers short
          },
          // Custom 8-week view
          dayGrid8Week: {
            type: 'dayGrid',
            duration: { weeks: 8 },
            buttonText: '8 Weeks',
            fixedWeekCount: false,
            eventMinHeight: 25,
            dayHeaderFormat: { weekday: 'short' },
          },
        }}
        dayCellDidMount={({ date, el }) => {
          // BUGFIX: Use LOCAL date for all day comparisons, not UTC
          // When FullCalendar is in UTC mode, the cell dates are UTC
          // But we want gray/today/future based on LOCAL date, not UTC date
          const today = new Date();
          const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
          const cellDateStr = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;

          // Remove FullCalendar's built-in "today" class (which uses UTC)
          el.classList.remove('fc-day-today');

          if (cellDateStr < todayStr) {
            // Past days: gray
            el.style.backgroundColor = '#c0c0c0';
          } else if (cellDateStr === todayStr) {
            // Today: add FullCalendar's today class back (for yellow highlight)
            el.classList.add('fc-day-today');
          }
          // Future days: default styling (no background color override)
        }}
      />
      </div>

      {/* SubMenu */}
      <CalendarSubMenu
        menuAnchor={menuAnchor}
        handleClose={handleMenuClose}
        menuItems={menuItems}
        onActionSelected={handleMenuAction}
      />

      <CreateEventDetailModal
        open={isCreateModalOpen}
        onClose={() => {
          setCreateModalOpen(false);
          // Just refresh events after modal closes
          refreshEvents();
        }}
        selectedDate={clickedDate}
        editMode={isEditMode}
        eventToEdit={eventToEdit}
      />

      <ViewEventDetailModal
        open={isViewDetailModalOpen}
        onClose={() => setViewDetailModalOpen(false)}
        selectedDate={clickedDate}
        eventDetails={selectedEventDetails}
        onEventUpdated={handleEventUpdated}
        initialAction={pendingOccurrenceAction}
      />

      {/* TIEMPO-433: Spotlight-only modal — opened directly from event click in Spotlighter role */}
      <SpotlightOnlyModal
        open={isSpotlightOnlyModalOpen}
        onClose={() => setSpotlightOnlyModalOpen(false)}
        eventDetails={selectedEventDetails}
        onSpotlightsChanged={refreshEvents}
      />

      <ViewAIEventDetails
        open={isAIDetailModalOpen}
        onClose={() => setAIDetailModalOpen(false)}
        eventDetails={selectedAIEventDetails}
      />

      {/* TIEMPO-329: Welcome Modal - Shows on first visit based on user state */}
      <WelcomeModal
        open={showWelcomeModal}
        onClose={() => setShowWelcomeModal(false)}
      />

      {/* TIEMPO-440: MapCenterOnboardingModal merged into MapCenterModal —
          onboarding now triggers the same modal everyone else uses, opened
          via openMapCenterModal(). saveToCloudDefault clears needsOnboarding. */}

      {/* TIEMPO-408: floating map icon removed — CityPill in chrome replaces it. */}
    </div>
  );
};

export default CalendarPage;
