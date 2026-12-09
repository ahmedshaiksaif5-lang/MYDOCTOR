(() => {
  'use strict';

  const STORAGE_KEY = 'mydoctor_bookings_v1';
  const DATA = window.MYDOCTOR_DATA;

  // Application State
  const state = {
    city: 'Mysuru',
    neighborhood: '',
    query: '',
    specialty: 'All',
    availability: 'any',
    mode: 'all',
    maxDistance: 15,
    feeRange: 'any',
    minRating: 0,
    gender: 'any',
    sortBy: 'relevance',
    viewMode: 'list', // 'list' | 'map'
    mapZoom: 1,
    selectedMapDocId: null,
    drawerTab: 'upcoming',
    confirmCancelId: null,
    bookings: [],
    bookingDraft: null,
    saved: [],
    savedOnly: false,
    compare: [],
    theme: 'light',
    rescheduleDraft: null
  };

  // DOM References
  const els = {
    citySelect: document.getElementById('citySelect'),
    heroCityTagline: document.getElementById('heroCityTagline'),
    openBookingsBtn: document.getElementById('openBookingsBtn'),
    bookingsBadge: document.getElementById('bookingsBadge'),
    searchForm: document.getElementById('searchForm'),
    neighborhoodInput: document.getElementById('neighborhoodInput'),
    clearNeighborhoodBtn: document.getElementById('clearNeighborhoodBtn'),
    neighborhoodDropdown: document.getElementById('neighborhoodDropdown'),
    queryInput: document.getElementById('queryInput'),
    clearQueryBtn: document.getElementById('clearQueryBtn'),
    queryDropdown: document.getElementById('queryDropdown'),
    specialtyPills: document.getElementById('specialtyPills'),

    // Filters
    filterSidebar: document.getElementById('filterSidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    openMobileFiltersBtn: document.getElementById('openMobileFiltersBtn'),
    closeMobileFiltersBtn: document.getElementById('closeMobileFiltersBtn'),
    applyMobileFiltersBtn: document.getElementById('applyMobileFiltersBtn'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    activeFilterCount: document.getElementById('activeFilterCount'),
    mobileFilterBadge: document.getElementById('mobileFilterBadge'),
    distanceSlider: document.getElementById('distanceSlider'),
    distanceValue: document.getElementById('distanceValue'),
    modeFilter: document.getElementById('modeFilter'),
    genderFilter: document.getElementById('genderFilter'),

    // Results & Map
    resultsCountText: document.getElementById('resultsCountText'),
    activeChipsRow: document.getElementById('activeChipsRow'),
    sortSelect: document.getElementById('sortSelect'),
    listViewBtn: document.getElementById('listViewBtn'),
    mapViewBtn: document.getElementById('mapViewBtn'),
    doctorListView: document.getElementById('doctorListView'),
    doctorMapView: document.getElementById('doctorMapView'),
    emptyState: document.getElementById('emptyState'),
    mapCityHeading: document.getElementById('mapCityHeading'),
    mapSurface: document.getElementById('mapSurface'),
    mapLandmarksLayer: document.getElementById('mapLandmarksLayer'),
    mapNeighborhoodsLayer: document.getElementById('mapNeighborhoodsLayer'),
    mapPinsLayer: document.getElementById('mapPinsLayer'),
    mapQuickCard: document.getElementById('mapQuickCard'),
    zoomInBtn: document.getElementById('zoomInBtn'),
    zoomOutBtn: document.getElementById('zoomOutBtn'),
    zoomResetBtn: document.getElementById('zoomResetBtn'),

    // Modals & Drawer
    profileModal: document.getElementById('profileModal'),
    profileModalBody: document.getElementById('profileModalBody'),
    bookingModal: document.getElementById('bookingModal'),
    bookingModalTitle: document.getElementById('bookingModalTitle'),
    bookingStepper: document.getElementById('bookingStepper'),
    bookingDoctorStrip: document.getElementById('bookingDoctorStrip'),
    bookingStepBody: document.getElementById('bookingStepBody'),
    bookingStepFooter: document.getElementById('bookingStepFooter'),
    bookingsDrawer: document.getElementById('bookingsDrawer'),
    bookingsDrawerBackdrop: document.getElementById('bookingsDrawerBackdrop'),
    closeBookingsDrawerBtn: document.getElementById('closeBookingsDrawerBtn'),
    bookingsDrawerBody: document.getElementById('bookingsDrawerBody'),
    upcomingCount: document.getElementById('upcomingCount'),
    historyCount: document.getElementById('historyCount'),
    toast: document.getElementById('toast'),

    // New feature elements
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    emergencyBtn: document.getElementById('emergencyBtn'),
    emergencyModal: document.getElementById('emergencyModal'),
    savedBtn: document.getElementById('savedBtn'),
    savedBadge: document.getElementById('savedBadge'),
    compareTray: document.getElementById('compareTray'),
    compareModal: document.getElementById('compareModal'),
    compareModalBody: document.getElementById('compareModalBody'),
    rescheduleModal: document.getElementById('rescheduleModal'),
    rescheduleBody: document.getElementById('rescheduleBody'),
    rescheduleFooter: document.getElementById('rescheduleFooter')
  };

  // Utilities
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 3000);
  }

  function loadBookings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.bookings = parsed;
          return;
        }
      }
    } catch (err) {
      console.warn('Could not read bookings from localStorage:', err);
    }
    state.bookings = JSON.parse(JSON.stringify(DATA.DEFAULT_BOOKINGS));
    saveBookings();
  }

  function saveBookings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings));
    } catch (err) {
      console.warn('Could not save bookings to localStorage:', err);
    }
    updateBookingsBadge();
  }

  function updateBookingsBadge() {
    const upcoming = state.bookings.filter((b) => b.status === 'confirmed').length;
    const history = state.bookings.filter((b) => b.status !== 'confirmed').length;
    els.bookingsBadge.textContent = String(upcoming);
    els.upcomingCount.textContent = String(upcoming);
    els.historyCount.textContent = String(history);
  }

  function getDoctorById(id) {
    return DATA.DOCTORS.find((d) => d.id === id) || null;
  }

  // Filtering & Sorting Logic
  function getFilteredDoctors() {
    const cityDoctors = DATA.DOCTORS.filter((d) => d.city === state.city);
    const q = state.query.trim().toLowerCase();
    const nb = state.neighborhood.trim().toLowerCase();

    // Check if query matches symptom keywords -> mapped specialties
    const matchedSymptomSpecialties = new Set();
    if (q) {
      DATA.SYMPTOM_MAP.forEach((s) => {
        if (
          s.term.toLowerCase().includes(q) ||
          s.specialty.toLowerCase().includes(q) ||
          s.keywords.some((kw) => q.includes(kw) || kw.includes(q))
        ) {
          matchedSymptomSpecialties.add(s.specialty);
        }
      });
    }

    const filtered = cityDoctors.filter((doc) => {
      if (state.savedOnly && !state.saved.includes(doc.id)) return false;

      if (state.specialty !== 'All' && doc.specialty !== state.specialty) {
        return false;
      }

      if (nb && !doc.neighborhood.toLowerCase().includes(nb) && !doc.address.toLowerCase().includes(nb)) {
        return false;
      }

      if (q) {
        const haystack = [
          doc.name,
          doc.specialty,
          doc.clinic,
          doc.neighborhood,
          doc.qualifications,
          ...doc.conditions
        ]
          .join(' ')
          .toLowerCase();

        const directMatch = haystack.includes(q);
        const symptomMatch = matchedSymptomSpecialties.has(doc.specialty);
        if (!directMatch && !symptomMatch) return false;
      }

      if (state.availability === 'today' && doc.availabilityOffset > 0) return false;
      if (state.availability === 'tomorrow' && doc.availabilityOffset > 1) return false;
      if (state.availability === '3days' && doc.availabilityOffset > 3) return false;

      if (state.mode !== 'all' && !doc.modes.includes(state.mode)) return false;

      if (doc.distanceKm > state.maxDistance) return false;

      const activeFee = state.mode === 'video' && doc.videoFee ? doc.videoFee : doc.fee;
      if (state.feeRange === '0-500' && activeFee >= 500) return false;
      if (state.feeRange === '500-800' && (activeFee < 500 || activeFee > 800)) return false;
      if (state.feeRange === '800+' && activeFee < 800) return false;

      if (doc.rating < state.minRating) return false;

      if (state.gender !== 'any' && doc.gender !== state.gender) return false;

      return true;
    });

    // Sort
    filtered.sort((a, b) => {
      const feeA = state.mode === 'video' && a.videoFee ? a.videoFee : a.fee;
      const feeB = state.mode === 'video' && b.videoFee ? b.videoFee : b.fee;
      switch (state.sortBy) {
        case 'distance':
          return a.distanceKm - b.distanceKm;
        case 'rating':
          return b.rating - a.rating || b.reviewCount - a.reviewCount;
        case 'fee-asc':
          return feeA - feeB;
        case 'fee-desc':
          return feeB - feeA;
        case 'availability':
          return a.availabilityOffset - b.availabilityOffset || a.distanceKm - b.distanceKm;
        case 'relevance':
        default:
          return (
            a.availabilityOffset - b.availabilityOffset ||
            b.rating * 10 - a.rating * 10 ||
            a.distanceKm - b.distanceKm
          );
      }
    });

    return filtered;
  }

  function countActiveFilters() {
    let count = 0;
    if (state.neighborhood.trim()) count++;
    if (state.query.trim()) count++;
    if (state.specialty !== 'All') count++;
    if (state.availability !== 'any') count++;
    if (state.mode !== 'all') count++;
    if (state.maxDistance < 15) count++;
    if (state.feeRange !== 'any') count++;
    if (state.minRating > 0) count++;
    if (state.gender !== 'any') count++;
    if (state.savedOnly) count++;
    return count;
  }

  // Rendering Specialty Pills
  function renderSpecialtyPills() {
    els.specialtyPills.innerHTML = DATA.SPECIALTIES.map((spec) => {
      const active = state.specialty === spec.id ? 'active' : '';
      return `
        <button type="button" class="spec-pill ${active}" data-specialty="${escapeHtml(spec.id)}">
          <span aria-hidden="true">${escapeHtml(spec.icon)}</span>
          <span>${escapeHtml(spec.label)}</span>
        </button>
      `;
    }).join('');
  }

  // Active Filter Chips & Summary
  function renderFilterSummary(filteredCount) {
    const cityInfo = DATA.CITIES[state.city];
    els.heroCityTagline.textContent = `${cityInfo.name} • ${cityInfo.tagline}`;
    els.neighborhoodInput.placeholder = `All neighborhoods in ${cityInfo.name}`;
    els.resultsCountText.textContent = `Showing ${filteredCount} specialist${filteredCount === 1 ? '' : 's'} in ${cityInfo.name}`;

    const filterCount = countActiveFilters();
    [els.activeFilterCount, els.mobileFilterBadge].forEach((badge) => {
      badge.textContent = String(filterCount);
      badge.classList.toggle('hidden', filterCount === 0);
    });

    const chips = [];
    if (state.neighborhood.trim()) {
      chips.push({ key: 'neighborhood', label: `Area: ${state.neighborhood.trim()}` });
    }
    if (state.query.trim()) {
      chips.push({ key: 'query', label: `Search: "${state.query.trim()}"` });
    }
    if (state.specialty !== 'All') {
      chips.push({ key: 'specialty', label: state.specialty });
    }
    if (state.availability !== 'any') {
      const map = { today: 'Available Today', tomorrow: 'By Tomorrow', '3days': 'Next 3 Days' };
      chips.push({ key: 'availability', label: map[state.availability] });
    }
    if (state.mode !== 'all') {
      chips.push({ key: 'mode', label: state.mode === 'video' ? 'Video Consult' : 'In-Person' });
    }
    if (state.maxDistance < 15) {
      chips.push({ key: 'distance', label: `≤ ${state.maxDistance} km` });
    }
    if (state.feeRange !== 'any') {
      const map = { '0-500': 'Under ₹500', '500-800': '₹500–₹800', '800+': '₹800+' };
      chips.push({ key: 'fee', label: map[state.feeRange] });
    }
    if (state.minRating > 0) {
      chips.push({ key: 'rating', label: `★ ${state.minRating}+` });
    }
    if (state.gender !== 'any') {
      chips.push({ key: 'gender', label: `${state.gender} Doctor` });
    }

    if (state.savedOnly) {
      chips.push({ key: 'saved', label: '♥ Saved only' });
    }

    els.activeChipsRow.innerHTML = chips
      .map(
        (c) => `
      <span class="active-filter-chip">
        <span>${escapeHtml(c.label)}</span>
        <button type="button" data-clear-chip="${escapeHtml(c.key)}" aria-label="Remove ${escapeHtml(c.label)} filter">&times;</button>
      </span>
    `
      )
      .join('');
  }

  // Render List View
  function renderDoctorList(doctors) {
    if (doctors.length === 0) {
      els.doctorListView.innerHTML = '';
      els.emptyState.classList.toggle('hidden', state.viewMode !== 'list');
      return;
    }

    els.emptyState.classList.add('hidden');
    els.doctorListView.innerHTML = doctors
      .map((doc) => {
        const displayFee = state.mode === 'video' && doc.videoFee ? doc.videoFee : doc.fee;
        const feeNote = state.mode === 'video' ? 'Video consult fee' : 'In-clinic consultation';
        return `
        <article class="doctor-card" data-doc-id="${escapeHtml(doc.id)}">
          <div class="doc-card-main">
            <div class="doc-avatar" style="background:${escapeHtml(doc.avatarBg)}">
              <span>${escapeHtml(doc.initials)}</span>
              ${doc.verified ? '<span class="verified-dot" title="Verified Specialist">✓</span>' : ''}
            </div>
            <div class="doc-info">
              <div class="doc-name-row">
                <h3 class="doc-name" data-action="profile" data-doc-id="${escapeHtml(doc.id)}">${escapeHtml(doc.name)}</h3>
                <span class="doc-specialty-tag">${escapeHtml(doc.specialty)}</span>
              </div>
              <p class="doc-quals">${escapeHtml(doc.qualifications)} • ${doc.experience} yrs exp</p>
              <div class="doc-meta-line">
                <span class="doc-clinic">${escapeHtml(doc.clinic)}</span>
                <span>• ${escapeHtml(doc.neighborhood)} (${doc.distanceKm} km away)</span>
              </div>
              <div class="doc-tags">
                <span class="rating-pill">★ ${doc.rating.toFixed(1)} (${doc.reviewCount})</span>
                ${
                  doc.modes.includes('in-person')
                    ? '<span class="mode-badge in-person">🏥 In-Person</span>'
                    : ''
                }
                ${
                  doc.modes.includes('video')
                    ? '<span class="mode-badge video">📹 Video Consult</span>'
                    : ''
                }
                <span class="mode-badge in-person">🗣 ${escapeHtml(doc.languages.slice(0, 2).join(', '))}</span>
              </div>
            </div>
          </div>

          <div class="doc-card-aside">
            <div>
              <div class="doc-fee-row">
                <span class="fee-amount">₹${displayFee}</span>
                <span class="fee-label">${feeNote}</span>
              </div>
            </div>
            <div class="next-slot-box">Next: ${escapeHtml(doc.nextSlotLabel)}</div>
            <div class="doc-card-buttons">
              <button type="button" class="btn btn-primary" data-action="book" data-doc-id="${escapeHtml(doc.id)}">
                Book Appointment
              </button>
              <button type="button" class="btn btn-outline" data-action="profile" data-doc-id="${escapeHtml(doc.id)}">
                View Profile
              </button>
            </div>
            <div class="card-extra-actions">
              <button type="button" class="save-btn ${state.saved.includes(doc.id) ? 'saved' : ''}" data-save-doc="${escapeHtml(doc.id)}" aria-pressed="${state.saved.includes(doc.id)}">
                ${state.saved.includes(doc.id) ? '♥ Saved' : '♡ Save'}
              </button>
              <label class="compare-check">
                <input type="checkbox" data-compare-id="${escapeHtml(doc.id)}" ${state.compare.includes(doc.id) ? 'checked' : ''} ${!state.compare.includes(doc.id) && state.compare.length >= MAX_COMPARE ? 'disabled' : ''} />
                <span>Compare</span>
              </label>
            </div>
          </div>
        </article>
      `;
      })
      .join('');
  }

  // Render Map View
  function renderMapView(doctors) {
    const cityInfo = DATA.CITIES[state.city];
    els.mapCityHeading.textContent = `${cityInfo.name} Specialist Map (${doctors.length})`;
    els.mapSurface.style.transform = `scale(${state.mapZoom})`;

    // Landmarks
    els.mapLandmarksLayer.innerHTML = cityInfo.landmarks
      .map(
        (lm) => `
      <div class="map-landmark ${escapeHtml(lm.type)}" style="left:${lm.x}%;top:${lm.y}%">
        ${escapeHtml(lm.name)}
      </div>
    `
      )
      .join('');

    // Neighborhood labels
    els.mapNeighborhoodsLayer.innerHTML = cityInfo.neighborhoods
      .map(
        (nb) => `
      <div class="map-neighborhood-label" style="left:${nb.x}%;top:${nb.y}%">
        ${escapeHtml(nb.name)}
      </div>
    `
      )
      .join('');

    // Pins (offset overlapping pins slightly if two doctors are in same spot)
    const usedCoords = {};
    els.mapPinsLayer.innerHTML = doctors
      .map((doc) => {
        const key = `${doc.mapPos.x}-${doc.mapPos.y}`;
        const count = usedCoords[key] || 0;
        usedCoords[key] = count + 1;
        const offsetX = count * 4.5;
        const offsetY = count * -3.5;
        const selected = state.selectedMapDocId === doc.id ? 'selected' : '';
        const fee = state.mode === 'video' && doc.videoFee ? doc.videoFee : doc.fee;
        return `
        <button
          type="button"
          class="map-pin ${selected}"
          style="left:${doc.mapPos.x + offsetX}%;top:${doc.mapPos.y + offsetY}%"
          data-map-pin="${escapeHtml(doc.id)}"
          aria-label="${escapeHtml(doc.name)} in ${escapeHtml(doc.neighborhood)}, fee ₹${fee}"
        >
          <span>₹${fee}</span>
          <span>• ${escapeHtml(doc.specialty.slice(0, 5))}</span>
        </button>
      `;
      })
      .join('');

    // Quick-Book Card
    const selectedDoc = doctors.find((d) => d.id === state.selectedMapDocId) || doctors[0] || null;
    if (!selectedDoc) {
      els.mapQuickCard.classList.add('hidden');
      els.mapQuickCard.innerHTML = '';
      return;
    }

    state.selectedMapDocId = selectedDoc.id;
    const displayFee = state.mode === 'video' && selectedDoc.videoFee ? selectedDoc.videoFee : selectedDoc.fee;

    els.mapQuickCard.classList.remove('hidden');
    els.mapQuickCard.innerHTML = `
      <div class="quick-card-top">
        <div class="quick-card-doc">
          <div class="quick-card-avatar" style="background:${escapeHtml(selectedDoc.avatarBg)}">
            ${escapeHtml(selectedDoc.initials)}
          </div>
          <div>
            <h4>${escapeHtml(selectedDoc.name)}</h4>
            <p>${escapeHtml(selectedDoc.specialty)} • ${escapeHtml(selectedDoc.clinic)}</p>
            <p>${escapeHtml(selectedDoc.neighborhood)} (${selectedDoc.distanceKm} km)</p>
          </div>
        </div>
        <button type="button" id="closeQuickCardBtn" class="clear-input-btn" aria-label="Close quick card">&times;</button>
      </div>
      <div class="quick-card-meta">
        <span><strong>★ ${selectedDoc.rating.toFixed(1)}</strong> (${selectedDoc.reviewCount} reviews)</span>
        <span style="color:var(--success);font-weight:700">${escapeHtml(selectedDoc.nextSlotLabel)}</span>
        <span><strong>₹${displayFee}</strong></span>
      </div>
      <div class="quick-card-actions">
        <button type="button" class="btn btn-outline" data-action="profile" data-doc-id="${escapeHtml(selectedDoc.id)}">View Profile</button>
        <button type="button" class="btn btn-primary" data-action="book" data-doc-id="${escapeHtml(selectedDoc.id)}">Quick Book</button>
      </div>
    `;
  }

  function render() {
    const doctors = getFilteredDoctors();
    renderSpecialtyPills();
    renderFilterSummary(doctors.length);
    renderCompareTray();
    updateSavedUi();

    if (state.viewMode === 'list') {
      els.doctorListView.classList.remove('hidden');
      els.doctorMapView.classList.add('hidden');
      renderDoctorList(doctors);
    } else {
      els.doctorListView.classList.add('hidden');
      els.emptyState.classList.add('hidden');
      els.doctorMapView.classList.remove('hidden');
      renderMapView(doctors);
    }
  }

  // Autocomplete Helpers
  function renderNeighborhoodDropdown() {
    const val = state.neighborhood.trim().toLowerCase();
    const neighborhoods = DATA.CITIES[state.city].neighborhoods;
    const matches = neighborhoods.filter((n) => !val || n.name.toLowerCase().includes(val));

    if (matches.length === 0) {
      els.neighborhoodDropdown.classList.add('hidden');
      return;
    }

    els.neighborhoodDropdown.innerHTML = `
      <div class="ac-group-title">${escapeHtml(state.city)} Neighborhoods</div>
      <button type="button" class="ac-item" data-nb="">
        <span>All neighborhoods in ${escapeHtml(state.city)}</span>
        <span class="ac-tag">All</span>
      </button>
      ${matches
        .map(
          (nb) => `
        <button type="button" class="ac-item" data-nb="${escapeHtml(nb.name)}">
          <span>${escapeHtml(nb.name)}</span>
          <span class="ac-item-sub">${escapeHtml(state.city)}</span>
        </button>
      `
        )
        .join('')}
    `;
    els.neighborhoodDropdown.classList.remove('hidden');
  }

  function renderQueryDropdown() {
    const q = els.queryInput.value.trim().toLowerCase();
    const cityDocs = DATA.DOCTORS.filter((d) => d.city === state.city);

    const symptomMatches = DATA.SYMPTOM_MAP.filter(
      (s) =>
        !q ||
        s.term.toLowerCase().includes(q) ||
        s.specialty.toLowerCase().includes(q) ||
        s.keywords.some((kw) => kw.includes(q) || q.includes(kw))
    ).slice(0, 4);

    const specMatches = DATA.SPECIALTIES.filter(
      (sp) => sp.id !== 'All' && (!q || sp.label.toLowerCase().includes(q))
    ).slice(0, 4);

    const docMatches = cityDocs
      .filter(
        (d) =>
          !q ||
          d.name.toLowerCase().includes(q) ||
          d.clinic.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q)
      )
      .slice(0, 4);

    if (!symptomMatches.length && !specMatches.length && !docMatches.length) {
      els.queryDropdown.classList.add('hidden');
      return;
    }

    let html = '';
    if (symptomMatches.length) {
      html += `<div class="ac-group-title">Symptoms &amp; Concerns</div>`;
      html += symptomMatches
        .map(
          (s) => `
        <button type="button" class="ac-item" data-ac-type="symptom" data-ac-value="${escapeHtml(s.specialty)}" data-ac-label="${escapeHtml(s.term)}">
          <span>${escapeHtml(s.term)}</span>
          <span class="ac-tag">${escapeHtml(s.specialty)}</span>
        </button>
      `
        )
        .join('');
    }

    if (specMatches.length) {
      html += `<div class="ac-group-title">Specialties</div>`;
      html += specMatches
        .map(
          (sp) => `
        <button type="button" class="ac-item" data-ac-type="specialty" data-ac-value="${escapeHtml(sp.id)}">
          <span>${escapeHtml(sp.label)}</span>
          <span class="ac-tag">Specialty</span>
        </button>
      `
        )
        .join('');
    }

    if (docMatches.length) {
      html += `<div class="ac-group-title">Doctors in ${escapeHtml(state.city)}</div>`;
      html += docMatches
        .map(
          (d) => `
        <button type="button" class="ac-item" data-ac-type="doctor" data-ac-value="${escapeHtml(d.name)}" data-doc-id="${escapeHtml(d.id)}">
          <div>
            <div>${escapeHtml(d.name)}</div>
            <div class="ac-item-sub">${escapeHtml(d.specialty)} • ${escapeHtml(d.neighborhood)}</div>
          </div>
          <span class="ac-tag">★ ${d.rating.toFixed(1)}</span>
        </button>
      `
        )
        .join('');
    }

    els.queryDropdown.innerHTML = html;
    els.queryDropdown.classList.remove('hidden');
  }

  // Doctor Profile Modal
  function openProfileModal(docId) {
    const doc = getDoctorById(docId);
    if (!doc) return;

    els.profileModalBody.innerHTML = `
      <div class="profile-hero">
        <div class="profile-avatar-lg" style="background:${escapeHtml(doc.avatarBg)}">
          ${escapeHtml(doc.initials)}
        </div>
        <div>
          <h2 id="profileModalTitle">${escapeHtml(doc.name)}</h2>
          <p class="doc-quals">${escapeHtml(doc.qualifications)}</p>
          <div class="doc-tags">
            <span class="doc-specialty-tag">${escapeHtml(doc.specialty)}</span>
            <span class="rating-pill">★ ${doc.rating.toFixed(1)} (${doc.reviewCount} reviews)</span>
            <span class="mode-badge in-person">Reg: ${escapeHtml(doc.regNo)}</span>
          </div>
        </div>
      </div>

      <div class="profile-stats-grid">
        <div class="stat-box">
          <span class="stat-val">${doc.experience} yrs</span>
          <span class="stat-lbl">Experience</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">₹${doc.fee}</span>
          <span class="stat-lbl">In-Person Fee</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">${doc.videoFee ? '₹' + doc.videoFee : 'N/A'}</span>
          <span class="stat-lbl">Video Consult</span>
        </div>
        <div class="stat-box">
          <span class="stat-val">${doc.distanceKm} km</span>
          <span class="stat-lbl">${escapeHtml(doc.neighborhood)}</span>
        </div>
      </div>

      <div class="profile-section">
        <h3>About</h3>
        <p>${escapeHtml(doc.bio)}</p>
      </div>

      <div class="profile-section">
        <h3>Clinic &amp; Location</h3>
        <p><strong>${escapeHtml(doc.clinic)}</strong><br />${escapeHtml(doc.address)}</p>
      </div>

      <div class="profile-section">
        <h3>Languages Spoken</h3>
        <p>${escapeHtml(doc.languages.join(' • '))}</p>
      </div>

      <div class="profile-section">
        <h3>Conditions &amp; Procedures</h3>
        <div class="condition-tags">
          ${doc.conditions.map((c) => `<span class="condition-tag">${escapeHtml(c)}</span>`).join('')}
        </div>
      </div>

      <div class="profile-section">
        <h3>Recent Patient Reviews</h3>
        ${doc.reviews
          .map(
            (r) => `
          <div class="review-card">
            <div class="review-head">
              <span>${escapeHtml(r.author)}</span>
              <span>★ ${r.rating} • ${escapeHtml(r.date)}</span>
            </div>
            <p>${escapeHtml(r.text)}</p>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="profile-footer-cta">
        <div>
          <div style="font-size:0.8rem;color:var(--text-muted)">Next Available Slot</div>
          <div style="font-weight:800;color:var(--success)">${escapeHtml(doc.nextSlotLabel)}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline" data-profile-save="${escapeHtml(doc.id)}">${state.saved.includes(doc.id) ? '♥ Saved' : '♡ Save'}</button>
          <button type="button" class="btn btn-primary" data-profile-book="${escapeHtml(doc.id)}">
            Book Appointment (₹${doc.fee})
          </button>
        </div>
      </div>
    `;

    els.profileModal.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  // 4-Step Booking Modal Logic
  function findFirstAvailableDay(doc) {
    for (let offset = 0; offset <= 3; offset++) {
      const s = doc.slots[offset];
      if (s && (s.morning.length || s.afternoon.length || s.evening.length)) {
        return offset;
      }
    }
    return 1;
  }

  function isSlotTaken(doctorId, dateKey, timeSlot) {
    return state.bookings.some(
      (b) =>
        b.status === 'confirmed' &&
        b.doctorId === doctorId &&
        b.dateKey === dateKey &&
        b.timeSlot === timeSlot
    );
  }

  function openBookingModal(docId) {
    const doc = getDoctorById(docId);
    if (!doc) return;

    const initialMode =
      state.mode === 'video' && doc.modes.includes('video')
        ? 'video'
        : doc.modes.includes('in-person')
          ? 'in-person'
          : 'video';

    const initialOffset = findFirstAvailableDay(doc);
    const daySlots = doc.slots[initialOffset];
    const allSlotsForDay = [...daySlots.morning, ...daySlots.afternoon, ...daySlots.evening];
    const dateKey = DATA.formatDateKey(initialOffset);
    const firstOpenSlot = allSlotsForDay.find((t) => !isSlotTaken(doc.id, dateKey, t)) || '';

    state.bookingDraft = {
      step: 1,
      doctorId: doc.id,
      mode: initialMode,
      dayOffset: initialOffset,
      timeSlot: firstOpenSlot,
      patientName: '',
      patientPhone: '',
      patientEmail: '',
      patientAge: '',
      patientGender: 'Female',
      visitingFor: 'Myself',
      symptoms: state.query.trim(),
      paymentMethod: 'Pay at Clinic',
      error: '',
      confirmedBookingId: null
    };

    els.bookingModalTitle.textContent = `Book with ${doc.name}`;
    renderBookingModal();
    els.bookingModal.classList.remove('hidden');
  }

  function renderBookingModal() {
    const draft = state.bookingDraft;
    const doc = getDoctorById(draft.doctorId);
    if (!doc) return;

    // Update Stepper
    els.bookingStepper.querySelectorAll('.step-item').forEach((item) => {
      const s = Number(item.dataset.step);
      item.classList.toggle('active', s === draft.step);
      item.classList.toggle('done', s < draft.step || (draft.step === 4 && s === 4));
    });

    const activeFee = draft.mode === 'video' && doc.videoFee ? doc.videoFee : doc.fee;

    // Doctor Strip
    els.bookingDoctorStrip.innerHTML = `
      <div class="booking-doc-left">
        <div class="mini-avatar" style="background:${escapeHtml(doc.avatarBg)}">${escapeHtml(doc.initials)}</div>
        <div>
          <div style="font-weight:700;font-size:0.92rem">${escapeHtml(doc.name)}</div>
          <div style="font-size:0.78rem;color:var(--text-secondary)">${escapeHtml(doc.specialty)} • ${escapeHtml(doc.clinic)}, ${escapeHtml(doc.neighborhood)}</div>
        </div>
      </div>
      <div style="text-align:right">
        <div style="font-weight:800;font-size:1rem">₹${activeFee}</div>
        <div style="font-size:0.72rem;color:var(--text-muted)">${draft.mode === 'video' ? 'Video' : 'In-Person'}</div>
      </div>
    `;

    // Step Content
    if (draft.step === 1) {
      const supportsVideo = doc.modes.includes('video');
      const supportsInPerson = doc.modes.includes('in-person');
      const dateTabs = [0, 1, 2, 3].map((offset) => {
        const s = doc.slots[offset];
        const count = s.morning.length + s.afternoon.length + s.evening.length;
        return {
          offset,
          label: DATA.formatReadableDate(offset),
          count
        };
      });

      const currentDaySlots = doc.slots[draft.dayOffset];
      const dateKey = DATA.formatDateKey(draft.dayOffset);

      const renderSlotGroup = (title, times) => {
        if (!times.length) return '';
        return `
          <div class="slot-period">
            <div class="slot-period-title">${title}</div>
            <div class="slot-grid">
              ${times
                .map((t) => {
                  const taken = isSlotTaken(doc.id, dateKey, t);
                  const selected = draft.timeSlot === t ? 'selected' : '';
                  return `<button type="button" class="slot-btn ${selected}" data-slot="${escapeHtml(t)}" ${taken ? 'disabled title="Already booked"' : ''}>${escapeHtml(t)}</button>`;
                })
                .join('')}
            </div>
          </div>
        `;
      };

      const noSlotsAtAll =
        !currentDaySlots.morning.length &&
        !currentDaySlots.afternoon.length &&
        !currentDaySlots.evening.length;

      els.bookingStepBody.innerHTML = `
        <div class="mode-select-grid">
          <button type="button" class="mode-option-card ${draft.mode === 'in-person' ? 'selected' : ''} ${!supportsInPerson ? 'disabled' : ''}" data-book-mode="in-person" ${!supportsInPerson ? 'disabled' : ''}>
            <div style="font-weight:700">🏥 In-Person Visit</div>
            <div style="font-size:0.8rem;color:var(--text-secondary)">Clinic consultation • ₹${doc.fee}</div>
          </button>
          <button type="button" class="mode-option-card ${draft.mode === 'video' ? 'selected' : ''} ${!supportsVideo ? 'disabled' : ''}" data-book-mode="video" ${!supportsVideo ? 'disabled' : ''}>
            <div style="font-weight:700">📹 Video Consultation</div>
            <div style="font-size:0.8rem;color:var(--text-secondary)">${supportsVideo ? `Online HD call • ₹${doc.videoFee}` : 'Not offered'}</div>
          </button>
        </div>

        <div class="date-tabs">
          ${dateTabs
            .map(
              (dt) => `
            <button type="button" class="date-tab ${draft.dayOffset === dt.offset ? 'selected' : ''}" data-day-offset="${dt.offset}">
              ${escapeHtml(dt.label)} (${dt.count})
            </button>
          `
            )
            .join('')}
        </div>

        ${
          noSlotsAtAll
            ? '<p style="color:var(--text-muted);font-size:0.9rem;padding:12px 0">No remaining slots on this day. Please pick another date tab above.</p>'
            : renderSlotGroup('Morning', currentDaySlots.morning) +
              renderSlotGroup('Afternoon', currentDaySlots.afternoon) +
              renderSlotGroup('Evening', currentDaySlots.evening)
        }
        ${draft.error ? `<div class="form-error">${escapeHtml(draft.error)}</div>` : ''}
      `;

      els.bookingStepFooter.innerHTML = `
        <button type="button" class="btn btn-outline" data-close-modal="bookingModal">Cancel</button>
        <button type="button" class="btn btn-primary" id="bookNextBtn">Continue to Patient Details →</button>
      `;
    } else if (draft.step === 2) {
      els.bookingStepBody.innerHTML = `
        <div class="form-grid">
          <div class="form-field">
            <label for="bkName">Patient Full Name *</label>
            <input type="text" id="bkName" value="${escapeHtml(draft.patientName)}" placeholder="e.g., Aarav Sharma" />
          </div>
          <div class="form-field">
            <label for="bkPhone">Mobile Number *</label>
            <input type="tel" id="bkPhone" value="${escapeHtml(draft.patientPhone)}" placeholder="10-digit mobile number" maxlength="15" />
          </div>
          <div class="form-field">
            <label for="bkEmail">Email Address</label>
            <input type="email" id="bkEmail" value="${escapeHtml(draft.patientEmail)}" placeholder="you@example.com" />
          </div>
          <div class="form-field">
            <label for="bkAge">Age *</label>
            <input type="number" id="bkAge" min="1" max="110" value="${escapeHtml(draft.patientAge)}" placeholder="Years" />
          </div>
          <div class="form-field">
            <label for="bkGender">Gender</label>
            <select id="bkGender">
              <option value="Female" ${draft.patientGender === 'Female' ? 'selected' : ''}>Female</option>
              <option value="Male" ${draft.patientGender === 'Male' ? 'selected' : ''}>Male</option>
              <option value="Other" ${draft.patientGender === 'Other' ? 'selected' : ''}>Other</option>
            </select>
          </div>
          <div class="form-field">
            <label for="bkFor">Booking For</label>
            <select id="bkFor">
              <option value="Myself" ${draft.visitingFor === 'Myself' ? 'selected' : ''}>Myself</option>
              <option value="Family Member" ${draft.visitingFor === 'Family Member' ? 'selected' : ''}>Family Member</option>
            </select>
          </div>
          <div class="form-field full">
            <label for="bkSymptoms">Symptoms / Reason for Visit</label>
            <textarea id="bkSymptoms" rows="2" placeholder="Briefly describe symptoms or questions for the doctor...">${escapeHtml(draft.symptoms)}</textarea>
          </div>
        </div>
        ${draft.error ? `<div class="form-error">${escapeHtml(draft.error)}</div>` : ''}
      `;

      els.bookingStepFooter.innerHTML = `
        <button type="button" class="btn btn-outline" id="bookBackBtn">← Back</button>
        <button type="button" class="btn btn-primary" id="bookNextBtn">Review &amp; Confirm →</button>
      `;
    } else if (draft.step === 3) {
      const dateLabel = DATA.formatReadableDate(draft.dayOffset);
      els.bookingStepBody.innerHTML = `
        <div class="review-summary-card">
          <div class="review-line"><span>Appointment</span><strong>${escapeHtml(dateLabel)}, ${escapeHtml(draft.timeSlot)}</strong></div>
          <div class="review-line"><span>Consultation Mode</span><strong>${draft.mode === 'video' ? '📹 Video Consultation' : '🏥 In-Person Clinic Visit'}</strong></div>
          <div class="review-line"><span>Patient</span><strong>${escapeHtml(draft.patientName)} (${escapeHtml(draft.patientAge)} yrs, ${escapeHtml(draft.patientGender)})</strong></div>
          <div class="review-line"><span>Contact</span><strong>${escapeHtml(draft.patientPhone)}</strong></div>
          ${draft.symptoms ? `<div class="review-line"><span>Notes</span><span>${escapeHtml(draft.symptoms)}</span></div>` : ''}
          <div class="review-line"><span>Consultation Fee</span><strong>₹${activeFee}</strong></div>
          <div class="review-line"><span>Platform Booking Fee</span><strong style="color:var(--success)">FREE (₹0)</strong></div>
          <div class="review-line" style="font-size:1rem"><span><strong>Total Payable</strong></span><strong>₹${activeFee}</strong></div>
        </div>

        <div style="font-size:0.82rem;font-weight:700;margin-bottom:8px;color:var(--text-secondary)">Select Payment Option</div>
        <div class="payment-options">
          ${['Pay at Clinic', 'UPI', 'Card']
            .map(
              (pm) => `
            <button type="button" class="pay-option ${draft.paymentMethod === pm ? 'selected' : ''}" data-pay-method="${pm}">
              ${pm === 'Pay at Clinic' ? '🏥 Pay at Clinic' : pm === 'UPI' ? '📱 UPI Instant' : '💳 Card'}
            </button>
          `
            )
            .join('')}
        </div>
      `;

      els.bookingStepFooter.innerHTML = `
        <button type="button" class="btn btn-outline" id="bookBackBtn">← Edit Details</button>
        <button type="button" class="btn btn-primary" id="bookConfirmBtn">Confirm Booking (₹${activeFee})</button>
      `;
    } else if (draft.step === 4) {
      const dateLabel = DATA.formatReadableDate(draft.dayOffset);
      els.bookingStepBody.innerHTML = `
        <div class="confirmation-box">
          <div class="confirm-check" aria-hidden="true">✓</div>
          <h3 style="margin:0 0 4px">Appointment Confirmed!</h3>
          <p style="margin:0;color:var(--text-secondary);font-size:0.9rem">
            Saved to your device. Present this Booking ID at ${draft.mode === 'video' ? 'video check-in' : 'clinic reception'}.
          </p>
          <div class="booking-id-pill">${escapeHtml(draft.confirmedBookingId)}</div>

          <div class="review-summary-card" style="text-align:left">
            <div class="review-line"><span>Doctor</span><strong>${escapeHtml(doc.name)}</strong></div>
            <div class="review-line"><span>When</span><strong>${escapeHtml(dateLabel)} at ${escapeHtml(draft.timeSlot)}</strong></div>
            <div class="review-line"><span>Location</span><strong>${draft.mode === 'video' ? 'Online Video Link' : escapeHtml(doc.clinic + ', ' + doc.neighborhood)}</strong></div>
            <div class="review-line"><span>Payment</span><strong>${escapeHtml(draft.paymentMethod)} (₹${activeFee})</strong></div>
          </div>
        </div>
      `;

      els.bookingStepFooter.innerHTML = `
        <button type="button" class="btn btn-outline" data-close-modal="bookingModal">Done</button>
        <button type="button" class="btn btn-soft" id="bookIcsBtn">📅 Add to calendar</button>
        <button type="button" class="btn btn-primary" id="viewInBookingsBtn">Open My Bookings</button>
      `;
    }
  }

  function syncStep2Draft() {
    const draft = state.bookingDraft;
    if (!draft || draft.step !== 2) return;
    const nameEl = document.getElementById('bkName');
    const phoneEl = document.getElementById('bkPhone');
    const emailEl = document.getElementById('bkEmail');
    const ageEl = document.getElementById('bkAge');
    const genderEl = document.getElementById('bkGender');
    const forEl = document.getElementById('bkFor');
    const symEl = document.getElementById('bkSymptoms');
    if (nameEl) draft.patientName = nameEl.value.trim();
    if (phoneEl) draft.patientPhone = phoneEl.value.trim();
    if (emailEl) draft.patientEmail = emailEl.value.trim();
    if (ageEl) draft.patientAge = ageEl.value.trim();
    if (genderEl) draft.patientGender = genderEl.value;
    if (forEl) draft.visitingFor = forEl.value;
    if (symEl) draft.symptoms = symEl.value.trim();
  }

  function handleBookingNext() {
    const draft = state.bookingDraft;
    draft.error = '';

    if (draft.step === 1) {
      if (!draft.timeSlot) {
        draft.error = 'Please select an available time slot to continue.';
        renderBookingModal();
        return;
      }
      draft.step = 2;
      renderBookingModal();
      return;
    }

    if (draft.step === 2) {
      syncStep2Draft();
      const { patientName: name, patientPhone: phone, patientAge: age } = draft;

      if (name.length < 2) {
        draft.error = 'Please enter the patient’s full name.';
        renderBookingModal();
        return;
      }
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 10) {
        draft.error = 'Please enter a valid 10-digit mobile number.';
        renderBookingModal();
        return;
      }
      if (!age || Number(age) < 1 || Number(age) > 110) {
        draft.error = 'Please enter a valid age between 1 and 110.';
        renderBookingModal();
        return;
      }

      draft.step = 3;
      renderBookingModal();
    }
  }

  function handleBookingConfirm() {
    const draft = state.bookingDraft;
    const doc = getDoctorById(draft.doctorId);
    const activeFee = draft.mode === 'video' && doc.videoFee ? doc.videoFee : doc.fee;
    const bookingId = 'MYD-' + Math.floor(10000 + Math.random() * 90000);

    const newBooking = {
      id: bookingId,
      doctorId: doc.id,
      doctorName: doc.name,
      doctorInitials: doc.initials,
      doctorAvatarBg: doc.avatarBg,
      specialty: doc.specialty,
      clinic: doc.clinic,
      neighborhood: doc.neighborhood,
      city: doc.city,
      mode: draft.mode,
      dateKey: DATA.formatDateKey(draft.dayOffset),
      dateLabel: DATA.formatReadableDate(draft.dayOffset),
      timeSlot: draft.timeSlot,
      patientName: draft.patientName,
      patientPhone: draft.patientPhone,
      patientEmail: draft.patientEmail,
      patientAge: draft.patientAge,
      patientGender: draft.patientGender,
      visitingFor: draft.visitingFor,
      symptoms: draft.symptoms || 'General specialist consultation',
      fee: activeFee,
      paymentMethod: draft.paymentMethod,
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    state.bookings.unshift(newBooking);
    saveBookings();
    draft.confirmedBookingId = bookingId;
    draft.step = 4;
    renderBookingModal();
    showToast(`Appointment ${bookingId} confirmed!`);
  }

  // My Bookings Drawer
  function openBookingsDrawer() {
    state.confirmCancelId = null;
    renderBookingsDrawer();
    els.bookingsDrawerBackdrop.classList.remove('hidden');
    els.bookingsDrawer.classList.remove('hidden');
  }

  function closeBookingsDrawer() {
    els.bookingsDrawerBackdrop.classList.add('hidden');
    els.bookingsDrawer.classList.add('hidden');
  }

  function renderBookingsDrawer() {
    updateBookingsBadge();

    document.querySelectorAll('.drawer-tab').forEach((tab) => {
      const isSelected = tab.dataset.tab === state.drawerTab;
      tab.classList.toggle('active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
    });

    const items = state.bookings.filter((b) =>
      state.drawerTab === 'upcoming' ? b.status === 'confirmed' : b.status !== 'confirmed'
    );

    if (items.length === 0) {
      els.bookingsDrawerBody.innerHTML = `
        <div class="empty-state" style="padding:32px 16px">
          <div class="empty-icon" aria-hidden="true">📅</div>
          <h3>No ${state.drawerTab === 'upcoming' ? 'upcoming' : 'past or cancelled'} bookings</h3>
          <p>${state.drawerTab === 'upcoming' ? 'Browse nearby specialists and book an appointment in 4 quick steps.' : 'Your completed and cancelled appointments will appear here.'}</p>
        </div>
      `;
      return;
    }

    els.bookingsDrawerBody.innerHTML = items
      .map((b) => {
        const isConfirming = state.confirmCancelId === b.id;
        return `
        <div class="booking-card">
          <div class="booking-card-top">
            <div class="booking-doc-left">
              <div class="mini-avatar" style="background:${escapeHtml(b.doctorAvatarBg)}">${escapeHtml(b.doctorInitials)}</div>
              <div>
                <div style="font-weight:700;font-size:0.95rem">${escapeHtml(b.doctorName)}</div>
                <div style="font-size:0.78rem;color:var(--text-secondary)">${escapeHtml(b.specialty)} • ${escapeHtml(b.id)}</div>
              </div>
            </div>
            <span class="status-badge ${escapeHtml(b.status)}">${escapeHtml(b.status)}</span>
          </div>

          <div class="booking-card-details">
            <div><strong>When:</strong> ${escapeHtml(b.dateLabel)} at ${escapeHtml(b.timeSlot)}</div>
            <div><strong>Where:</strong> ${b.mode === 'video' ? '📹 Video Consultation' : `🏥 ${escapeHtml(b.clinic)}, ${escapeHtml(b.neighborhood)} (${escapeHtml(b.city)})`}</div>
            <div><strong>Patient:</strong> ${escapeHtml(b.patientName)} • ₹${b.fee} (${escapeHtml(b.paymentMethod)})</div>
          </div>

          <div class="booking-card-actions">
            <button type="button" class="btn-link" data-drawer-profile="${escapeHtml(b.doctorId)}">View Doctor</button>
            ${
              b.status === 'confirmed'
                ? `<div class="booking-action-group">
                    <button type="button" class="btn btn-soft btn-sm" data-ics="${escapeHtml(b.id)}">📅 Calendar</button>
                    <button type="button" class="btn btn-outline btn-sm" data-reschedule-init="${escapeHtml(b.id)}">Reschedule</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-cancel-init="${escapeHtml(b.id)}">Cancel</button>
                  </div>`
                : `<button type="button" class="btn btn-soft" style="padding:6px 12px;font-size:0.8rem" data-rebook="${escapeHtml(b.doctorId)}">Book Again</button>`
            }
          </div>

          ${
            isConfirming
              ? `
            <div class="cancel-confirm-bar">
              <span>Cancel this appointment?</span>
              <div style="display:flex;gap:6px">
                <button type="button" class="btn btn-outline" style="padding:4px 10px;font-size:0.76rem" data-cancel-abort="${escapeHtml(b.id)}">Keep</button>
                <button type="button" class="btn btn-danger-outline" style="padding:4px 10px;font-size:0.76rem;background:var(--danger);color:#fff;border-color:var(--danger)" data-cancel-confirm="${escapeHtml(b.id)}">Yes, Cancel</button>
              </div>
            </div>
          `
              : ''
          }
        </div>
      `;
      })
      .join('');
  }

  // Mobile Filter Sidebar Drawer
  function openMobileFilters() {
    els.sidebarBackdrop.classList.remove('hidden');
    els.filterSidebar.classList.add('open');
  }

  function closeMobileFilters() {
    els.sidebarBackdrop.classList.add('hidden');
    els.filterSidebar.classList.remove('open');
  }

  // Reset Filters
  function resetAllFilters() {
    state.neighborhood = '';
    state.query = '';
    state.specialty = 'All';
    state.availability = 'any';
    state.mode = 'all';
    state.maxDistance = 15;
    state.feeRange = 'any';
    state.minRating = 0;
    state.gender = 'any';
    state.savedOnly = false;

    els.neighborhoodInput.value = '';
    els.queryInput.value = '';
    els.clearNeighborhoodBtn.classList.add('hidden');
    els.clearQueryBtn.classList.add('hidden');

    document.querySelector('input[name="availability"][value="any"]').checked = true;
    document.querySelector('input[name="fee"][value="any"]').checked = true;
    document.querySelector('input[name="rating"][value="0"]').checked = true;
    els.distanceSlider.value = '15';
    els.distanceValue.textContent = 'Within 15 km';

    els.modeFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'all'));
    els.genderFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.gender === 'any'));

    render();
  }

  // Event Wiring
  function bindEvents() {
    // City Selector
    els.citySelect.addEventListener('change', (e) => {
      state.city = e.target.value;
      state.compare = [];
      state.neighborhood = '';
      state.selectedMapDocId = null;
      els.neighborhoodInput.value = '';
      els.clearNeighborhoodBtn.classList.add('hidden');
      render();
      showToast(`Switched location to ${state.city}`);
    });

    // Neighborhood Autocomplete
    els.neighborhoodInput.addEventListener('focus', renderNeighborhoodDropdown);
    els.neighborhoodInput.addEventListener('input', (e) => {
      state.neighborhood = e.target.value;
      els.clearNeighborhoodBtn.classList.toggle('hidden', !state.neighborhood);
      renderNeighborhoodDropdown();
      render();
    });

    els.neighborhoodDropdown.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nb]');
      if (!btn) return;
      state.neighborhood = btn.dataset.nb;
      els.neighborhoodInput.value = state.neighborhood;
      els.clearNeighborhoodBtn.classList.toggle('hidden', !state.neighborhood);
      els.neighborhoodDropdown.classList.add('hidden');
      render();
    });

    els.clearNeighborhoodBtn.addEventListener('click', () => {
      state.neighborhood = '';
      els.neighborhoodInput.value = '';
      els.clearNeighborhoodBtn.classList.add('hidden');
      render();
    });

    // Query Autocomplete
    els.queryInput.addEventListener('focus', renderQueryDropdown);
    els.queryInput.addEventListener('input', (e) => {
      state.query = e.target.value;
      els.clearQueryBtn.classList.toggle('hidden', !state.query);
      renderQueryDropdown();
      render();
    });

    els.queryDropdown.addEventListener('click', (e) => {
      const item = e.target.closest('[data-ac-type]');
      if (!item) return;
      const { acType, acValue, acLabel, docId } = item.dataset;
      if (acType === 'specialty') {
        state.specialty = acValue;
        state.query = '';
        els.queryInput.value = '';
      } else if (acType === 'symptom') {
        state.specialty = acValue;
        state.query = acLabel;
        els.queryInput.value = acLabel;
      } else if (acType === 'doctor') {
        state.query = acValue;
        els.queryInput.value = acValue;
        if (docId) state.selectedMapDocId = docId;
      }
      els.clearQueryBtn.classList.toggle('hidden', !els.queryInput.value);
      els.queryDropdown.classList.add('hidden');
      render();
    });

    els.clearQueryBtn.addEventListener('click', () => {
      state.query = '';
      els.queryInput.value = '';
      els.clearQueryBtn.classList.add('hidden');
      render();
    });

    els.searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      els.neighborhoodDropdown.classList.add('hidden');
      els.queryDropdown.classList.add('hidden');
      render();
    });

    // Quick symptom chips
    document.querySelectorAll('.quick-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = chip.dataset.query;
        state.query = val;
        state.specialty = 'All';
        els.queryInput.value = val;
        els.clearQueryBtn.classList.remove('hidden');
        render();
      });
    });

    // Close dropdowns on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.neighborhood-field')) {
        els.neighborhoodDropdown.classList.add('hidden');
      }
      if (!e.target.closest('.query-field')) {
        els.queryDropdown.classList.add('hidden');
      }
    });

    // Specialty Pills
    els.specialtyPills.addEventListener('click', (e) => {
      const pill = e.target.closest('.spec-pill');
      if (!pill) return;
      state.specialty = pill.dataset.specialty;
      render();
    });

    // Sidebar Filters
    document.getElementById('availabilityFilter').addEventListener('change', (e) => {
      if (e.target.name === 'availability') {
        state.availability = e.target.value;
        render();
      }
    });

    els.modeFilter.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.mode = btn.dataset.mode;
      els.modeFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });

    els.distanceSlider.addEventListener('input', (e) => {
      state.maxDistance = Number(e.target.value);
      els.distanceValue.textContent = `Within ${state.maxDistance} km`;
      render();
    });

    document.getElementById('feeFilter').addEventListener('change', (e) => {
      if (e.target.name === 'fee') {
        state.feeRange = e.target.value;
        render();
      }
    });

    document.getElementById('ratingFilter').addEventListener('change', (e) => {
      if (e.target.name === 'rating') {
        state.minRating = Number(e.target.value);
        render();
      }
    });

    els.genderFilter.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.gender = btn.dataset.gender;
      els.genderFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });

    els.resetFiltersBtn.addEventListener('click', resetAllFilters);
    els.emptyResetBtn.addEventListener('click', resetAllFilters);

    // Clear individual active chips
    els.activeChipsRow.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-clear-chip]');
      if (!btn) return;
      const key = btn.dataset.clearChip;
      if (key === 'saved') {
        state.savedOnly = false;
      } else if (key === 'neighborhood') {
        state.neighborhood = '';
        els.neighborhoodInput.value = '';
        els.clearNeighborhoodBtn.classList.add('hidden');
      } else if (key === 'query') {
        state.query = '';
        els.queryInput.value = '';
        els.clearQueryBtn.classList.add('hidden');
      } else if (key === 'specialty') {
        state.specialty = 'All';
      } else if (key === 'availability') {
        state.availability = 'any';
        document.querySelector('input[name="availability"][value="any"]').checked = true;
      } else if (key === 'mode') {
        state.mode = 'all';
        els.modeFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === 'all'));
      } else if (key === 'distance') {
        state.maxDistance = 15;
        els.distanceSlider.value = '15';
        els.distanceValue.textContent = 'Within 15 km';
      } else if (key === 'fee') {
        state.feeRange = 'any';
        document.querySelector('input[name="fee"][value="any"]').checked = true;
      } else if (key === 'rating') {
        state.minRating = 0;
        document.querySelector('input[name="rating"][value="0"]').checked = true;
      } else if (key === 'gender') {
        state.gender = 'any';
        els.genderFilter.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.gender === 'any'));
      }
      render();
    });

    // Mobile Filters Drawer
    els.openMobileFiltersBtn.addEventListener('click', openMobileFilters);
    els.closeMobileFiltersBtn.addEventListener('click', closeMobileFilters);
    els.applyMobileFiltersBtn.addEventListener('click', closeMobileFilters);
    els.sidebarBackdrop.addEventListener('click', closeMobileFilters);

    // Sort & View Toggle
    els.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      render();
    });

    els.listViewBtn.addEventListener('click', () => {
      state.viewMode = 'list';
      els.listViewBtn.classList.add('active');
      els.listViewBtn.setAttribute('aria-pressed', 'true');
      els.mapViewBtn.classList.remove('active');
      els.mapViewBtn.setAttribute('aria-pressed', 'false');
      render();
    });

    els.mapViewBtn.addEventListener('click', () => {
      state.viewMode = 'map';
      els.mapViewBtn.classList.add('active');
      els.mapViewBtn.setAttribute('aria-pressed', 'true');
      els.listViewBtn.classList.remove('active');
      els.listViewBtn.setAttribute('aria-pressed', 'false');
      render();
    });

    // Map Interactions
    els.mapPinsLayer.addEventListener('click', (e) => {
      const pin = e.target.closest('[data-map-pin]');
      if (!pin) return;
      state.selectedMapDocId = pin.dataset.mapPin;
      renderMapView(getFilteredDoctors());
    });

    els.mapQuickCard.addEventListener('click', (e) => {
      if (e.target.closest('#closeQuickCardBtn')) {
        state.selectedMapDocId = null;
        els.mapQuickCard.classList.add('hidden');
        els.mapPinsLayer.querySelectorAll('.map-pin').forEach((p) => p.classList.remove('selected'));
        return;
      }
      const actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;
      if (actionBtn.dataset.action === 'profile') openProfileModal(actionBtn.dataset.docId);
      if (actionBtn.dataset.action === 'book') openBookingModal(actionBtn.dataset.docId);
    });

    els.zoomInBtn.addEventListener('click', () => {
      state.mapZoom = Math.min(1.6, +(state.mapZoom + 0.15).toFixed(2));
      els.mapSurface.style.transform = `scale(${state.mapZoom})`;
    });

    els.zoomOutBtn.addEventListener('click', () => {
      state.mapZoom = Math.max(0.85, +(state.mapZoom - 0.15).toFixed(2));
      els.mapSurface.style.transform = `scale(${state.mapZoom})`;
    });

    els.zoomResetBtn.addEventListener('click', () => {
      state.mapZoom = 1;
      els.mapSurface.style.transform = 'scale(1)';
    });

    // Doctor Card Actions
    els.doctorListView.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-action]');
      if (!trigger) return;
      const { action, docId } = trigger.dataset;
      if (action === 'profile') openProfileModal(docId);
      if (action === 'book') openBookingModal(docId);
    });

    // Profile Modal Events
    els.profileModal.addEventListener('click', (e) => {
      if (e.target === els.profileModal || e.target.closest('[data-close-modal="profileModal"]')) {
        closeModal(els.profileModal);
        return;
      }
      const bookBtn = e.target.closest('[data-profile-book]');
      if (bookBtn) {
        const docId = bookBtn.dataset.profileBook;
        closeModal(els.profileModal);
        openBookingModal(docId);
      }
    });

    // Booking Modal Events
    els.bookingModal.addEventListener('click', (e) => {
      if (e.target === els.bookingModal || e.target.closest('[data-close-modal="bookingModal"]')) {
        closeModal(els.bookingModal);
        return;
      }

      const draft = state.bookingDraft;
      if (!draft) return;

      const modeBtn = e.target.closest('[data-book-mode]');
      if (modeBtn && !modeBtn.disabled) {
        draft.mode = modeBtn.dataset.bookMode;
        draft.error = '';
        renderBookingModal();
        return;
      }

      const dayBtn = e.target.closest('[data-day-offset]');
      if (dayBtn) {
        draft.dayOffset = Number(dayBtn.dataset.dayOffset);
        const doc = getDoctorById(draft.doctorId);
        const s = doc.slots[draft.dayOffset];
        const all = [...s.morning, ...s.afternoon, ...s.evening];
        const dateKey = DATA.formatDateKey(draft.dayOffset);
        draft.timeSlot = all.find((t) => !isSlotTaken(doc.id, dateKey, t)) || '';
        draft.error = '';
        renderBookingModal();
        return;
      }

      const slotBtn = e.target.closest('[data-slot]');
      if (slotBtn && !slotBtn.disabled) {
        draft.timeSlot = slotBtn.dataset.slot;
        draft.error = '';
        renderBookingModal();
        return;
      }

      const payBtn = e.target.closest('[data-pay-method]');
      if (payBtn) {
        draft.paymentMethod = payBtn.dataset.payMethod;
        renderBookingModal();
        return;
      }

      if (e.target.closest('#bookNextBtn')) {
        handleBookingNext();
        return;
      }

      if (e.target.closest('#bookBackBtn')) {
        syncStep2Draft();
        draft.step = Math.max(1, draft.step - 1);
        draft.error = '';
        renderBookingModal();
        return;
      }

      if (e.target.closest('#bookConfirmBtn')) {
        handleBookingConfirm();
        return;
      }

      if (e.target.closest('#viewInBookingsBtn')) {
        closeModal(els.bookingModal);
        state.drawerTab = 'upcoming';
        openBookingsDrawer();
      }
    });

    // My Bookings Drawer Events
    els.openBookingsBtn.addEventListener('click', openBookingsDrawer);
    els.closeBookingsDrawerBtn.addEventListener('click', closeBookingsDrawer);
    els.bookingsDrawerBackdrop.addEventListener('click', closeBookingsDrawer);

    document.querySelectorAll('.drawer-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.drawerTab = tab.dataset.tab;
        state.confirmCancelId = null;
        renderBookingsDrawer();
      });
    });

    els.bookingsDrawerBody.addEventListener('click', (e) => {
      const cancelInit = e.target.closest('[data-cancel-init]');
      if (cancelInit) {
        state.confirmCancelId = cancelInit.dataset.cancelInit;
        renderBookingsDrawer();
        return;
      }

      const cancelAbort = e.target.closest('[data-cancel-abort]');
      if (cancelAbort) {
        state.confirmCancelId = null;
        renderBookingsDrawer();
        return;
      }

      const cancelConfirm = e.target.closest('[data-cancel-confirm]');
      if (cancelConfirm) {
        const id = cancelConfirm.dataset.cancelConfirm;
        const booking = state.bookings.find((b) => b.id === id);
        if (booking) {
          booking.status = 'cancelled';
          saveBookings();
          state.confirmCancelId = null;
          renderBookingsDrawer();
          showToast(`Booking ${id} cancelled`);
        }
        return;
      }

      const profBtn = e.target.closest('[data-drawer-profile]');
      if (profBtn) {
        closeBookingsDrawer();
        openProfileModal(profBtn.dataset.drawerProfile);
        return;
      }

      const rebookBtn = e.target.closest('[data-rebook]');
      if (rebookBtn) {
        closeBookingsDrawer();
        openBookingModal(rebookBtn.dataset.rebook);
      }
    });

    // Escape key closes overlays
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        els.neighborhoodDropdown.classList.add('hidden');
        els.queryDropdown.classList.add('hidden');
        closeModal(els.profileModal);
        closeModal(els.bookingModal);
        closeModal(els.compareModal);
        closeModal(els.emergencyModal);
        closeModal(els.rescheduleModal);
        closeBookingsDrawer();
        closeMobileFilters();
      }
    });
  }

  // ===== New features: Saved doctors, Compare, Dark mode, Emergency, Reschedule, Calendar export =====
  const SAVED_KEY = 'mydoctor_saved_v1';
  const THEME_KEY = 'mydoctor_theme_v1';
  const MAX_COMPARE = 3;

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      console.warn('Could not save to localStorage:', err);
    }
  }

  // --- 1. Saved doctors ---
  function loadSaved() {
    const stored = readStore(SAVED_KEY, []);
    state.saved = Array.isArray(stored) ? stored.filter((id) => getDoctorById(id)) : [];
  }

  function updateSavedUi() {
    els.savedBadge.textContent = String(state.saved.length);
    els.savedBtn.classList.toggle('active', state.savedOnly);
    els.savedBtn.setAttribute('aria-pressed', String(state.savedOnly));
  }

  function toggleSaved(docId) {
    const doc = getDoctorById(docId);
    if (!doc) return;
    const idx = state.saved.indexOf(docId);
    if (idx >= 0) {
      state.saved.splice(idx, 1);
      showToast(`Removed ${doc.name} from saved`);
    } else {
      state.saved.push(docId);
      showToast(`Saved ${doc.name}`);
    }
    writeStore(SAVED_KEY, state.saved);
    render();
  }

  // --- 2. Compare doctors ---
  function renderCompareTray() {
    const docs = state.compare.map(getDoctorById).filter(Boolean);
    if (!docs.length) {
      els.compareTray.classList.add('hidden');
      els.compareTray.innerHTML = '';
      return;
    }
    els.compareTray.classList.remove('hidden');
    els.compareTray.innerHTML = `
      <div class="compare-tray-items">
        ${docs
          .map(
            (d) => `
          <span class="compare-chip">
            <span class="compare-chip-avatar" style="background:${escapeHtml(d.avatarBg)}">${escapeHtml(d.initials)}</span>
            <span>${escapeHtml(d.name.replace('Dr. ', 'Dr. '))}</span>
            <button type="button" data-compare-remove="${escapeHtml(d.id)}" aria-label="Remove ${escapeHtml(d.name)} from comparison">&times;</button>
          </span>`
          )
          .join('')}
      </div>
      <div class="compare-tray-actions">
        <span class="compare-hint">${docs.length < 2 ? 'Pick 1 more to compare' : `${docs.length} of ${MAX_COMPARE} selected`}</span>
        <button type="button" class="btn-link" id="compareClearBtn">Clear</button>
        <button type="button" class="btn btn-primary" id="compareOpenBtn" ${docs.length < 2 ? 'disabled' : ''}>Compare</button>
      </div>
    `;
  }

  function toggleCompare(docId, checked) {
    const idx = state.compare.indexOf(docId);
    if (checked && idx < 0) {
      if (state.compare.length >= MAX_COMPARE) {
        showToast(`You can compare up to ${MAX_COMPARE} doctors`);
      } else {
        state.compare.push(docId);
      }
    } else if (!checked && idx >= 0) {
      state.compare.splice(idx, 1);
    }
    render();
  }

  function openCompareModal() {
    const docs = state.compare.map(getDoctorById).filter(Boolean);
    if (docs.length < 2) {
      showToast('Select at least 2 doctors to compare');
      return;
    }

    const minOf = (fn, list = docs) => Math.min(...list.map(fn));
    const maxOf = (fn, list = docs) => Math.max(...list.map(fn));
    const withVideo = docs.filter((d) => d.videoFee);

    const rows = [
      { label: 'Specialty', val: (d) => d.specialty },
      { label: 'Clinic', val: (d) => `${d.clinic}, ${d.neighborhood}` },
      { label: 'Experience', val: (d) => `${d.experience} yrs`, best: (d) => d.experience === maxOf((x) => x.experience) },
      { label: 'Rating', val: (d) => `★ ${d.rating.toFixed(1)} (${d.reviewCount})`, best: (d) => d.rating === maxOf((x) => x.rating) },
      { label: 'In-person fee', val: (d) => (d.modes.includes('in-person') ? `₹${d.fee}` : 'Not offered'), best: (d) => d.modes.includes('in-person') && d.fee === minOf((x) => x.fee, docs.filter((x) => x.modes.includes('in-person'))) },
      { label: 'Video fee', val: (d) => (d.videoFee && d.modes.includes('video') ? `₹${d.videoFee}` : 'Not offered'), best: (d) => !!d.videoFee && withVideo.length > 1 && d.videoFee === minOf((x) => x.videoFee, withVideo) },
      { label: 'Distance', val: (d) => `${d.distanceKm} km`, best: (d) => d.distanceKm === minOf((x) => x.distanceKm) },
      { label: 'Next slot', val: (d) => d.nextSlotLabel, best: (d) => d.availabilityOffset === minOf((x) => x.availabilityOffset) },
      { label: 'Consult modes', val: (d) => d.modes.map((m) => (m === 'video' ? 'Video' : 'In-person')).join(' + ') },
      { label: 'Languages', val: (d) => d.languages.join(', ') }
    ];

    els.compareModalBody.innerHTML = `
      <h2 id="compareModalTitle" class="compare-title">Compare doctors</h2>
      <p class="compare-sub">The best value in each row is highlighted.</p>
      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th scope="col"></th>
              ${docs
                .map(
                  (d) => `
                <th scope="col">
                  <div class="compare-head">
                    <div class="mini-avatar" style="background:${escapeHtml(d.avatarBg)}">${escapeHtml(d.initials)}</div>
                    <div>
                      <div class="compare-head-name">${escapeHtml(d.name)}</div>
                      <button type="button" class="btn-link" data-compare-drop="${escapeHtml(d.id)}">Remove</button>
                    </div>
                  </div>
                </th>`
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <th scope="row">${escapeHtml(r.label)}</th>
                ${docs.map((d) => `<td class="${r.best && r.best(d) ? 'best' : ''}">${escapeHtml(r.val(d))}</td>`).join('')}
              </tr>`
              )
              .join('')}
            <tr>
              <th scope="row"></th>
              ${docs.map((d) => `<td><button type="button" class="btn btn-primary" data-compare-book="${escapeHtml(d.id)}">Book</button></td>`).join('')}
            </tr>
          </tbody>
        </table>
      </div>
    `;
    els.compareModal.classList.remove('hidden');
  }

  // --- 3. Dark mode ---
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    const dark = theme === 'dark';
    els.themeToggleBtn.textContent = dark ? '☀️' : '🌙';
    els.themeToggleBtn.setAttribute('aria-pressed', String(dark));
    els.themeToggleBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  function initTheme() {
    const stored = readStore(THEME_KEY, null);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(stored === 'dark' || stored === 'light' ? stored : prefersDark ? 'dark' : 'light');
  }

  // --- 5. Reschedule ---
  function isSlotTakenByOther(doctorId, dateKey, timeSlot, excludeId) {
    return state.bookings.some(
      (b) =>
        b.status === 'confirmed' &&
        b.id !== excludeId &&
        b.doctorId === doctorId &&
        b.dateKey === dateKey &&
        b.timeSlot === timeSlot
    );
  }

  function openRescheduleModal(bookingId) {
    const booking = state.bookings.find((b) => b.id === bookingId);
    const doc = booking ? getDoctorById(booking.doctorId) : null;
    if (!booking || !doc) {
      showToast('Could not load this booking for rescheduling');
      return;
    }

    let firstOffset = 0;
    for (let offset = 0; offset <= 3; offset++) {
      const s = doc.slots[offset];
      const dateKey = DATA.formatDateKey(offset);
      const open = [...s.morning, ...s.afternoon, ...s.evening].some(
        (t) => !isSlotTakenByOther(doc.id, dateKey, t, booking.id) && !(dateKey === booking.dateKey && t === booking.timeSlot)
      );
      if (open) {
        firstOffset = offset;
        break;
      }
    }

    state.rescheduleDraft = { bookingId, dayOffset: firstOffset, timeSlot: '', error: '' };
    renderRescheduleModal();
    els.rescheduleModal.classList.remove('hidden');
  }

  function renderRescheduleModal() {
    const draft = state.rescheduleDraft;
    if (!draft) return;
    const booking = state.bookings.find((b) => b.id === draft.bookingId);
    const doc = booking ? getDoctorById(booking.doctorId) : null;
    if (!booking || !doc) return;

    const dateKey = DATA.formatDateKey(draft.dayOffset);
    const daySlots = doc.slots[draft.dayOffset];

    const tabs = [0, 1, 2, 3].map((offset) => {
      const key = DATA.formatDateKey(offset);
      const s = doc.slots[offset];
      const count = [...s.morning, ...s.afternoon, ...s.evening].filter(
        (t) => !isSlotTakenByOther(doc.id, key, t, booking.id) && !(key === booking.dateKey && t === booking.timeSlot)
      ).length;
      return `<button type="button" class="date-tab ${draft.dayOffset === offset ? 'selected' : ''}" data-rs-day="${offset}">${escapeHtml(DATA.formatReadableDate(offset))} (${count})</button>`;
    });

    const group = (title, times) => {
      if (!times.length) return '';
      return `
        <div class="slot-period">
          <div class="slot-period-title">${title}</div>
          <div class="slot-grid">
            ${times
              .map((t) => {
                const isCurrent = dateKey === booking.dateKey && t === booking.timeSlot;
                const taken = isSlotTakenByOther(doc.id, dateKey, t, booking.id);
                const selected = draft.timeSlot === t ? 'selected' : '';
                const title = isCurrent ? 'Your current appointment' : taken ? 'Already booked' : '';
                return `<button type="button" class="slot-btn ${selected}" data-rs-slot="${escapeHtml(t)}" ${isCurrent || taken ? `disabled title="${title}"` : ''}>${escapeHtml(t)}</button>`;
              })
              .join('')}
          </div>
        </div>`;
    };

    const empty = !daySlots.morning.length && !daySlots.afternoon.length && !daySlots.evening.length;

    els.rescheduleBody.innerHTML = `
      <div class="booking-doctor-strip">
        <div class="booking-doc-left">
          <div class="mini-avatar" style="background:${escapeHtml(doc.avatarBg)}">${escapeHtml(doc.initials)}</div>
          <div>
            <div style="font-weight:700;font-size:0.92rem">${escapeHtml(doc.name)}</div>
            <div style="font-size:0.78rem;color:var(--text-secondary)">Current: ${escapeHtml(booking.dateLabel)} at ${escapeHtml(booking.timeSlot)}</div>
          </div>
        </div>
        <div style="font-size:0.72rem;color:var(--text-muted)">${escapeHtml(booking.id)}</div>
      </div>
      <div class="date-tabs">${tabs.join('')}</div>
      ${
        empty
          ? '<p style="color:var(--text-muted);font-size:0.9rem;padding:12px 0">No slots on this day. Please pick another date tab above.</p>'
          : group('Morning', daySlots.morning) + group('Afternoon', daySlots.afternoon) + group('Evening', daySlots.evening)
      }
      ${draft.error ? `<div class="form-error">${escapeHtml(draft.error)}</div>` : ''}
    `;

    els.rescheduleFooter.innerHTML = `
      <button type="button" class="btn btn-outline" data-close-modal="rescheduleModal">Keep current time</button>
      <button type="button" class="btn btn-primary" id="rsConfirmBtn">Confirm new time</button>
    `;
  }

  function confirmReschedule() {
    const draft = state.rescheduleDraft;
    if (!draft) return;
    if (!draft.timeSlot) {
      draft.error = 'Please select a new time slot.';
      renderRescheduleModal();
      return;
    }
    const booking = state.bookings.find((b) => b.id === draft.bookingId);
    if (!booking) return;
    booking.dateKey = DATA.formatDateKey(draft.dayOffset);
    booking.dateLabel = DATA.formatReadableDate(draft.dayOffset);
    booking.timeSlot = draft.timeSlot;
    booking.rescheduledAt = new Date().toISOString();
    saveBookings();
    closeModal(els.rescheduleModal);
    state.rescheduleDraft = null;
    renderBookingsDrawer();
    showToast(`Booking ${booking.id} moved to ${booking.dateLabel}, ${booking.timeSlot}`);
  }

  // --- 6. Add to calendar (.ics) ---
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function slotToDate(dateKey, slot) {
    const [y, m, d] = dateKey.split('-').map(Number);
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slot || '');
    let hours = 9;
    let minutes = 0;
    if (match) {
      hours = Number(match[1]) % 12;
      if (match[3].toUpperCase() === 'PM') hours += 12;
      minutes = Number(match[2]);
    }
    return new Date(y, m - 1, d, hours, minutes);
  }

  function icsLocal(dt) {
    return `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}T${pad2(dt.getHours())}${pad2(dt.getMinutes())}00`;
  }

  function icsEscape(text) {
    return String(text || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function downloadIcs(bookingId) {
    const b = state.bookings.find((x) => x.id === bookingId);
    if (!b) return;
    const start = slotToDate(b.dateKey, b.timeSlot);
    const end = new Date(start.getTime() + 30 * 60000);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const location = b.mode === 'video' ? 'Video consultation' : `${b.clinic}, ${b.neighborhood}, ${b.city}`;
    const description = [
      `Booking ID: ${b.id}`,
      `Patient: ${b.patientName}`,
      `Reason: ${b.symptoms}`,
      `Fee: Rs ${b.fee} (${b.paymentMethod})`
    ].join('\n');

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//myDoctor//Appointments//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${b.id}@mydoctor.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsLocal(start)}`,
      `DTEND:${icsLocal(end)}`,
      `SUMMARY:${icsEscape(`${b.doctorName} (${b.specialty})`)}`,
      `LOCATION:${icsEscape(location)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      'DESCRIPTION:Doctor appointment in 1 hour',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `appointment-${b.id}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Calendar file downloaded');
  }

  // --- Event wiring for the new features ---
  function bindNewFeatureEvents() {
    // Dark mode
    els.themeToggleBtn.addEventListener('click', () => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      writeStore(THEME_KEY, next);
    });

    // Saved-only toggle
    els.savedBtn.addEventListener('click', () => {
      if (!state.savedOnly && state.saved.length === 0) {
        showToast('Tap Save on a doctor card to build your list');
        return;
      }
      state.savedOnly = !state.savedOnly;
      render();
    });

    // Emergency modal
    els.emergencyBtn.addEventListener('click', () => els.emergencyModal.classList.remove('hidden'));
    els.emergencyModal.addEventListener('click', (e) => {
      if (e.target === els.emergencyModal || e.target.closest('[data-close-modal="emergencyModal"]')) {
        closeModal(els.emergencyModal);
      }
    });

    // Card actions: save + compare checkbox
    els.doctorListView.addEventListener('click', (e) => {
      const saveBtn = e.target.closest('[data-save-doc]');
      if (saveBtn) toggleSaved(saveBtn.dataset.saveDoc);
    });
    els.doctorListView.addEventListener('change', (e) => {
      const box = e.target.closest('[data-compare-id]');
      if (box) toggleCompare(box.dataset.compareId, box.checked);
    });

    // Save from profile modal
    els.profileModal.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-profile-save]');
      if (!btn) return;
      const id = btn.dataset.profileSave;
      toggleSaved(id);
      btn.textContent = state.saved.includes(id) ? '♥ Saved' : '♡ Save';
    });

    // Compare tray
    els.compareTray.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-compare-remove]');
      if (rm) {
        toggleCompare(rm.dataset.compareRemove, false);
        return;
      }
      if (e.target.closest('#compareClearBtn')) {
        state.compare = [];
        render();
        return;
      }
      if (e.target.closest('#compareOpenBtn')) openCompareModal();
    });

    // Compare modal
    els.compareModal.addEventListener('click', (e) => {
      if (e.target === els.compareModal || e.target.closest('[data-close-modal="compareModal"]')) {
        closeModal(els.compareModal);
        return;
      }
      const drop = e.target.closest('[data-compare-drop]');
      if (drop) {
        state.compare = state.compare.filter((id) => id !== drop.dataset.compareDrop);
        render();
        if (state.compare.length < 2) closeModal(els.compareModal);
        else openCompareModal();
        return;
      }
      const book = e.target.closest('[data-compare-book]');
      if (book) {
        closeModal(els.compareModal);
        openBookingModal(book.dataset.compareBook);
      }
    });

    // Reschedule modal
    els.rescheduleModal.addEventListener('click', (e) => {
      if (e.target === els.rescheduleModal || e.target.closest('[data-close-modal="rescheduleModal"]')) {
        closeModal(els.rescheduleModal);
        state.rescheduleDraft = null;
        return;
      }
      const draft = state.rescheduleDraft;
      if (!draft) return;
      const dayBtn = e.target.closest('[data-rs-day]');
      if (dayBtn) {
        draft.dayOffset = Number(dayBtn.dataset.rsDay);
        draft.timeSlot = '';
        draft.error = '';
        renderRescheduleModal();
        return;
      }
      const slotBtn = e.target.closest('[data-rs-slot]');
      if (slotBtn && !slotBtn.disabled) {
        draft.timeSlot = slotBtn.dataset.rsSlot;
        draft.error = '';
        renderRescheduleModal();
        return;
      }
      if (e.target.closest('#rsConfirmBtn')) confirmReschedule();
    });

    // Drawer: add to calendar + reschedule
    els.bookingsDrawerBody.addEventListener('click', (e) => {
      const ics = e.target.closest('[data-ics]');
      if (ics) {
        downloadIcs(ics.dataset.ics);
        return;
      }
      const rs = e.target.closest('[data-reschedule-init]');
      if (rs) openRescheduleModal(rs.dataset.rescheduleInit);
    });

    // Booking confirmation: calendar button
    els.bookingModal.addEventListener('click', (e) => {
      if (e.target.closest('#bookIcsBtn') && state.bookingDraft && state.bookingDraft.confirmedBookingId) {
        downloadIcs(state.bookingDraft.confirmedBookingId);
      }
    });
  }

  // Initialize App
  function init() {
    initTheme();
    loadBookings();
    loadSaved();
    updateBookingsBadge();
    bindEvents();
    bindNewFeatureEvents();
    render();
  }

  init();
})();
