import { useEffect, useState } from 'react'
import './App.css'

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options })
  const payload = await response.json()
  if (!response.ok) {
    throw new Error(payload.error || `Request failed with status ${response.status}.`)
  }
  return payload
}

const DEFAULT_PROFILE = {
  name: 'Chandan Mishra',
  title: 'Relationship Manager',
  location: 'Mumbai, India',
  email: 'mishrachandanji@gmail.com',
  phone: '8850469591',
  whatsapp: '+91 8850469591',
  experienceYears: '6+ years',
  focus: 'New and used vehicle finance',
  summary: 'Relationship Manager with experience in new and used vehicle finance across DSA, dealer, and broker channels. Skilled in customer relationship management, loan processing, and operations coordination.',
  about: 'Finance professional and Relationship Manager with experience working with DSA, dealer, and broker channels across new car loans and used vehicle finance. Focused on understanding customer needs, coordinating loan requirements, maintaining strong relationships, and supporting smooth finance operations.',
  expertise: [
    { title: 'Leadership & People', skills: ['Relationship Management', 'Team Coordination', 'Communication', 'Customer Guidance'] },
    { title: 'Business & Operations', skills: ['Loan Operations', 'Planning', 'Process Coordination', 'Documentation'] },
    { title: 'Strategy & Delivery', skills: ['Sales Management', 'Customer Acquisition', 'Decision Making', 'Target Delivery'] },
    { title: 'Vehicle Finance', skills: ['New Car Loans', 'Used Vehicle Loans', 'Credit Processing', 'Customer Support'] },
  ],
  experience: [
    {
      role: 'Relationship Manager',
      company: 'Arka Fincap',
      department: 'Used Vehicle Loans',
      start: 'September 2025',
      end: 'Present',
      responsibilities: [
        'Manage customer relationships and provide support throughout the used vehicle loan process.',
        'Coordinate customer requirements, documentation, and financial product enquiries.',
      ],
    },
    {
      role: 'Business Development Manager',
      company: 'Tata Motors Finance',
      department: 'Used Vehicle Loans',
      start: 'November 2023',
      end: 'September 2025',
      responsibilities: [
        'Supported customers with used vehicle loan solutions and relationship management.',
        'Managed enquiries, documentation follow-ups, and operational coordination.',
      ],
    },
    {
      role: 'Relationship Manager',
      company: 'Bank of Baroda',
      department: 'New Car Loans',
      start: 'October 2020',
      end: 'October 2023',
      responsibilities: [
        'Handled new car loan customers and supported them through the application process.',
        'Built customer relationships and coordinated with internal teams for timely service.',
      ],
    },
  ],
  highlights: [
    {
      title: 'New Car Finance',
      description: 'Supported new-car loan customers at Bank of Baroda from October 2020 to October 2023.',
    },
    {
      title: 'Used Vehicle Finance',
      description: 'Built used-vehicle finance experience with Tata Motors Finance and Arka Fincap.',
    },
  ],
  education: [
    { qualification: 'Class 10', institution: '', detail: 'Completed', year: '2016' },
    { qualification: 'Class 12', institution: '', detail: 'Completed', year: '2018' },
    { qualification: 'Bachelor of Arts (B.A.)', institution: '', detail: 'Currently in Final Year', year: '' },
  ],
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [profile, setProfile] = useState(DEFAULT_PROFILE)
  const [profileDraft, setProfileDraft] = useState(DEFAULT_PROFILE)
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')
  const [mediaPreviews, setMediaPreviews] = useState([])
  const [galleryError, setGalleryError] = useState('')
  const [galleryLoading, setGalleryLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [ownerPassword, setOwnerPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [messages, setMessages] = useState([])
  const [inboxError, setInboxError] = useState('')
  const [contactStatus, setContactStatus] = useState('')
  const [contactError, setContactError] = useState('')
  const [galleryFilter, setGalleryFilter] = useState('all')
  const [selectedMedia, setSelectedMedia] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [activeSection, setActiveSection] = useState('')
  const [scrollProgress, setScrollProgress] = useState(0)

  useEffect(() => {
    let cancelled = false

    Promise.all([
      apiRequest('/api/media'),
      apiRequest('/api/auth/session'),
      apiRequest('/api/profile'),
    ])
      .then(([mediaResult, sessionResult, profileResult]) => {
        if (cancelled) return
        setMediaPreviews(mediaResult.media)
        setAuthenticated(sessionResult.authenticated)
        setProfile({ ...DEFAULT_PROFILE, ...profileResult.profile })
        if (sessionResult.authenticated) {
          void refreshMessages()
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setGalleryError(`Could not connect to the portfolio server: ${error.message}`)
        }
      })
      .finally(() => {
        if (!cancelled) setGalleryLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const updateProgress = () => {
      const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0)
    }

    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })
    window.addEventListener('resize', updateProgress)
    return () => {
      window.removeEventListener('scroll', updateProgress)
      window.removeEventListener('resize', updateProgress)
    }
  }, [])

  useEffect(() => {
    const sections = document.querySelectorAll('main section[id]')
    const observer = new IntersectionObserver((entries) => {
      const visibleSections = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)

      if (visibleSections[0]) {
        setActiveSection(visibleSections[0].target.id)
      }
    }, { rootMargin: '-15% 0px -70% 0px' })

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!selectedMedia) return undefined

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedMedia(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedMedia])

  const closeMenu = () => setMenuOpen(false)

  async function refreshMedia() {
    const result = await apiRequest('/api/media')
    setMediaPreviews(result.media)
  }

  async function refreshMessages() {
    try {
      const result = await apiRequest('/api/admin/messages')
      setMessages(result.messages)
      setInboxError('')
    } catch (error) {
      setInboxError(`Could not load messages: ${error.message}`)
    }
  }

  async function uploadMediaFiles(files) {
    if (files.length === 0) return

    setUploading(true)
    setGalleryError('')
    try {
      const formData = new FormData()
      files.forEach((file) => formData.append('media', file))
      await apiRequest('/api/media', { method: 'POST', body: formData })
      await refreshMedia()
    } catch (error) {
      setGalleryError(`Upload failed: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  function handleMediaUpload(event) {
    const files = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    void uploadMediaFiles(files)
  }

  function handleGalleryDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    void uploadMediaFiles(Array.from(event.dataTransfer.files))
  }

  async function handleMediaRemove(id) {
    setGalleryError('')
    try {
      await apiRequest(`/api/media/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setMediaPreviews((items) => items.filter((item) => item.id !== id))
      setSelectedMedia((item) => (item?.id === id ? null : item))
    } catch (error) {
      setGalleryError(`Could not remove this file: ${error.message}`)
    }
  }

  async function handleOwnerLogin(event) {
    event.preventDefault()
    setAuthError('')
    try {
      await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: ownerPassword }),
      })
      setAuthenticated(true)
      setShowLogin(false)
      setOwnerPassword('')
      await refreshMessages()
    } catch (error) {
      setAuthError(error.message)
    }
  }

  async function handleOwnerLogout() {
    setAuthError('')
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
      setAuthenticated(false)
      setMessages([])
      setShowLogin(false)
    } catch (error) {
      setAuthError(`Could not sign out: ${error.message}`)
    }
  }

  async function handleContactSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    setContactError('')
    setContactStatus('sending')
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(formData.entries())),
      })
      form.reset()
      setContactStatus('sent')
    } catch (error) {
      setContactStatus('')
      setContactError(error.message)
    }
  }

  async function handleMessageRemove(id) {
    setInboxError('')
    try {
      await apiRequest(`/api/admin/messages/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setMessages((items) => items.filter((item) => item.id !== id))
    } catch (error) {
      setInboxError(`Could not delete message: ${error.message}`)
    }
  }

  function updateProfileField(field, value) {
    setProfileDraft((draft) => ({ ...draft, [field]: value }))
  }

  function updateProfileItem(collection, index, field, value) {
    setProfileDraft((draft) => ({
      ...draft,
      [collection]: draft[collection].map((item, itemIndex) => (
        itemIndex === index ? { ...item, [field]: value } : item
      )),
    }))
  }

  function addProfileItem(collection, item) {
    setProfileDraft((draft) => ({ ...draft, [collection]: [...draft[collection], item] }))
  }

  function removeProfileItem(collection, index) {
    setProfileDraft((draft) => ({
      ...draft,
      [collection]: draft[collection].filter((_item, itemIndex) => itemIndex !== index),
    }))
  }

  async function handleProfileSave(event) {
    event.preventDefault()
    setProfileSaving(true)
    setProfileError('')
    setProfileNotice('')
    try {
      const result = await apiRequest('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileDraft),
      })
      setProfile(result.profile)
      setProfileDraft(result.profile)
      setEditingProfile(false)
      setProfileNotice('Resume details saved and published.')
    } catch (error) {
      setProfileError(error.message)
    } finally {
      setProfileSaving(false)
    }
  }

  const filteredMedia = mediaPreviews.filter((item) => (
    galleryFilter === 'all' || item.type.startsWith(galleryFilter === 'photos' ? 'image/' : 'video/')
  ))
  const photoCount = mediaPreviews.filter((item) => item.type.startsWith('image/')).length
  const videoCount = mediaPreviews.length - photoCount
  const nameParts = profile.name.trim().split(/\s+/)
  const familyName = nameParts.slice(1).join(' ')
  const financeCompanies = new Set(profile.experience.map((role) => role.company.trim()).filter(Boolean)).size
  const loanSegments = new Set(profile.experience.map((role) => role.department.trim()).filter(Boolean)).size
  const whatsappNumber = profile.whatsapp.replace(/\D/g, '')

  return (
    <div className="portfolio">
      <div className="scroll-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${scrollProgress})` }}></span>
      </div>
      <header className="site-header">
        <div className="wrap">
          <nav aria-label="Main navigation">
            <a className="brand" href="#home" onClick={closeMenu}>CHANDAN MISHRA<span>.</span></a>
            <button
              className="menu-toggle"
              type="button"
              aria-label="Toggle navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span></span><span></span>
            </button>
            <div className={menuOpen ? 'navlinks open' : 'navlinks'}>
              <a className={activeSection === 'about' ? 'active' : ''} href="#about" onClick={closeMenu}>About</a>
              <a className={activeSection === 'skills' ? 'active' : ''} href="#skills" onClick={closeMenu}>Expertise</a>
              <a className={activeSection === 'experience' ? 'active' : ''} href="#experience" onClick={closeMenu}>Experience</a>
              <a className={activeSection === 'achievements' ? 'active' : ''} href="#achievements" onClick={closeMenu}>Highlights</a>
              <a className={activeSection === 'education' ? 'active' : ''} href="#education" onClick={closeMenu}>Education</a>
              <a className={activeSection === 'gallery' ? 'active' : ''} href="#gallery" onClick={closeMenu}>Gallery</a>
              <a className={activeSection === 'contact' ? 'active' : ''} href="#contact" onClick={closeMenu}>Contact</a>
            </div>
          </nav>
        </div>
      </header>

      <main>
        <div className="wrap hero" id="home">
          <div>
            <div className="eyebrow">Hi, I&apos;m</div>
            <h1>{nameParts[0]}{familyName && <><br /><span>{familyName}</span></>}</h1>
            <p className="lead hero-role">{profile.title} <span>·</span> {profile.focus}</p>
            <p className="lead">{profile.summary}</p>
            <div className="hero-stats" aria-label="Career at a glance">
              <div><strong>{profile.experienceYears}</strong><span>Years of experience</span></div>
              <div><strong>{financeCompanies}</strong><span>Finance companies</span></div>
              <div><strong>{loanSegments}</strong><span>Loan segments</span></div>
            </div>
            <div className="actions">
              <a className="btn primary" href="#experience">Explore My Experience</a>
              <a className="btn secondary" href="#contact">Get in Touch</a>
              <button className="btn secondary" type="button" onClick={() => window.print()}>
                Download / Print Resume
              </button>
            </div>
          </div>

          <aside className="profile-card">
            <img
              className="profile-photo"
              src="/chandan-mishra.jpg"
              alt="Chandan Mishra"
            />
            <h2>{profile.name}</h2>
            <p>{profile.title}</p>
            <div className="quick">
              <div><strong>Location</strong><span>{profile.location}</span></div>
              <div><strong>Experience</strong><span>{profile.experienceYears}</span></div>
              <div><strong>Email</strong><span>{profile.email}</span></div>
              <div><strong>Contact</strong><span>{profile.phone}</span></div>
              <div><strong>Focus</strong><span>{profile.focus}</span></div>
            </div>
          </aside>
        </div>

        <section id="about">
          <div className="wrap">
            <div className="section-head">
              <small>01 / About</small>
              <h2>Professional Profile</h2>
              <p>Customer-focused finance professional with experience supporting customers through vehicle-loan journeys.</p>
            </div>
            <div className="card">
              <p>{profile.about}</p>
            </div>
          </div>
        </section>

        <section id="skills">
          <div className="wrap">
            <div className="section-head">
              <small>02 / Expertise</small>
              <h2>Core Competencies</h2>
              <p>Practical experience across customer relationships, vehicle finance, and loan operations.</p>
            </div>
            <div className="grid">
              {profile.expertise.map((group) => (
                <div className="card" key={group.title}>
                  <h3>{group.title}</h3>
                  <div className="taglist">
                    {group.skills.map((skill) => (
                      <span className="tag" key={skill}>{skill}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="experience">
          <div className="wrap">
            <div className="section-head">
              <small>03 / Career</small>
              <h2>Professional Experience</h2>
              <p>Experience across vehicle-finance products and customer relationship management.</p>
            </div>
            <div className="timeline">
              {profile.experience.map((role, index) => (
                <article className="card" key={`${role.company}-${role.start}-${index}`}>
                  <div className="date">{role.start} – {role.end}</div>
                  <h3>{role.role} — {role.company}</h3>
                  <p>{role.department}</p>
                  {role.responsibilities.length > 0 && (
                    <ul>{role.responsibilities.map((item, itemIndex) => <li key={`${item}-${itemIndex}`}>{item}</li>)}</ul>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="achievements">
          <div className="wrap">
            <div className="section-head">
              <small>04 / Highlights</small>
              <h2>Vehicle Finance Experience</h2>
              <p>Selected experience and strengths in the vehicle-finance sector.</p>
            </div>
            <div className="grid">
              {profile.highlights.map((highlight, index) => (
                <article className="card" key={`${highlight.title}-${index}`}>
                  <span className="highlight-icon" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{highlight.title}</h3>
                  <p>{highlight.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="education">
          <div className="wrap">
            <div className="section-head">
              <small>05 / Education</small>
              <h2>Education</h2>
            </div>
            <div className="grid">
              {profile.education.map((entry, index) => (
                <article className="card" key={`${entry.qualification}-${index}`}>
                  <h3>{entry.qualification}</h3>
                  {entry.institution && <p>{entry.institution}</p>}
                  <p>{[entry.detail, entry.year].filter(Boolean).join(' · ')}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="gallery">
          <div className="wrap">
            <div className="section-head">
              <small>06 / Moments</small>
              <h2>Photo &amp; Video Gallery</h2>
              <p>Browse shared moments. Only the portfolio owner can upload or remove photos and videos.</p>
            </div>
            <div
              className={`gallery-dropzone${isDragging ? ' is-dragging' : ''}`}
              onDragOver={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleGalleryDrop}
            >
              <div className="gallery-toolbar">
                <div className="gallery-filters" aria-label="Filter gallery">
                  <button className={galleryFilter === 'all' ? 'selected' : ''} type="button" onClick={() => setGalleryFilter('all')}>
                    All <span>{mediaPreviews.length}</span>
                  </button>
                  <button className={galleryFilter === 'photos' ? 'selected' : ''} type="button" onClick={() => setGalleryFilter('photos')}>
                    Photos <span>{photoCount}</span>
                  </button>
                  <button className={galleryFilter === 'videos' ? 'selected' : ''} type="button" onClick={() => setGalleryFilter('videos')}>
                    Videos <span>{videoCount}</span>
                  </button>
                </div>
                <div className="gallery-owner-actions">
                  {authenticated ? (
                    <>
                      <span className="owner-badge">Owner signed in</span>
                      <button className="gallery-secondary" type="button" onClick={handleOwnerLogout}>Sign out</button>
                      <label className={`btn primary gallery-upload${uploading ? ' is-uploading' : ''}`}>
                        {uploading ? 'Uploading…' : '＋ Add media'}
                        <input
                          type="file"
                          accept="image/*,video/*"
                          multiple
                          onChange={handleMediaUpload}
                          disabled={uploading}
                          aria-label="Upload photos or videos"
                        />
                      </label>
                    </>
                  ) : (
                    <button className="gallery-secondary" type="button" onClick={() => {
                      setShowLogin((visible) => !visible)
                      setAuthError('')
                    }}>
                      {showLogin ? 'Cancel' : 'Owner sign in'}
                    </button>
                  )}
                </div>
              </div>
              {galleryError && <p className="gallery-message" role="alert">{galleryError}</p>}
              {showLogin && !authenticated && (
                <form className="owner-login" onSubmit={handleOwnerLogin}>
                  <label>
                    Owner password
                    <input
                      type="password"
                      value={ownerPassword}
                      onChange={(event) => setOwnerPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <button className="btn primary" type="submit">Sign in</button>
                  {authError && <p role="alert">{authError}</p>}
                </form>
              )}
              {authError && authenticated && <p className="gallery-message" role="alert">{authError}</p>}
              {galleryLoading && <p className="gallery-loading">Loading gallery…</p>}
              {filteredMedia.length > 0 ? (
                <div className="media-grid">
                  {filteredMedia.map((item) => (
                    <article className="media-card" key={item.id}>
                      {item.type.startsWith('video/') ? (
                        <video src={item.url} controls preload="metadata">
                          Your browser does not support video playback.
                        </video>
                      ) : (
                        <button className="media-open" type="button" onClick={() => setSelectedMedia(item)} aria-label={`View ${item.name}`}>
                          <img src={item.url} alt={item.name} loading="lazy" />
                          <span>View photo</span>
                        </button>
                      )}
                      <div className="media-caption">
                        <span title={item.name}>{item.name}</span>
                        <div className="media-actions">
                          {item.type.startsWith('video/') && (
                            <button className="media-remove" type="button" onClick={() => setSelectedMedia(item)}>View</button>
                          )}
                          {authenticated && (
                            <button
                              type="button"
                              className="media-remove"
                              onClick={() => handleMediaRemove(item.id)}
                              aria-label={`Remove ${item.name}`}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="gallery-empty">
                  <span aria-hidden="true">▧</span>
                  <p>{galleryLoading ? 'Loading the portfolio gallery.' : mediaPreviews.length === 0 ? 'The gallery is empty for now.' : `No ${galleryFilter} in your gallery yet.`}</p>
                </div>
              )}
              {authenticated && (
                <div className="owner-dashboard">
                  <div className="owner-profile-tools">
                    <div className="inbox-heading">
                      <div>
                        <span className="eyebrow">Owner tools</span>
                        <h3>Customize resume</h3>
                      </div>
                      <button
                        className="gallery-secondary"
                        type="button"
                        onClick={() => {
                          setProfileError('')
                          setProfileNotice('')
                          if (editingProfile) {
                            setEditingProfile(false)
                          } else {
                            setProfileDraft(JSON.parse(JSON.stringify(profile)))
                            setEditingProfile(true)
                          }
                        }}
                      >
                        {editingProfile ? 'Close editor' : 'Edit resume'}
                      </button>
                    </div>
                    <p className="owner-help">Update your public profile, skills, work history, achievements, and education. Changes publish as soon as you save.</p>
                    {profileNotice && <p className="contact-success" role="status">{profileNotice}</p>}
                    {profileError && <p className="gallery-message" role="alert">{profileError}</p>}
                    {editingProfile && (
                      <form className="profile-editor" onSubmit={handleProfileSave}>
                        <div className="editor-group">
                          <h4>Profile and contact</h4>
                          <div className="editor-grid">
                            <label>Name<input value={profileDraft.name} onChange={(event) => updateProfileField('name', event.target.value)} maxLength="100" required /></label>
                            <label>Professional title<input value={profileDraft.title} onChange={(event) => updateProfileField('title', event.target.value)} maxLength="120" required /></label>
                            <label>Location<input value={profileDraft.location} onChange={(event) => updateProfileField('location', event.target.value)} maxLength="120" /></label>
                            <label>Experience<input value={profileDraft.experienceYears} onChange={(event) => updateProfileField('experienceYears', event.target.value)} maxLength="50" /></label>
                            <label>Email<input type="email" value={profileDraft.email} onChange={(event) => updateProfileField('email', event.target.value)} maxLength="254" required /></label>
                            <label>Phone<input value={profileDraft.phone} onChange={(event) => updateProfileField('phone', event.target.value)} maxLength="40" /></label>
                            <label>WhatsApp number<input value={profileDraft.whatsapp} onChange={(event) => updateProfileField('whatsapp', event.target.value)} maxLength="40" /></label>
                            <label>Professional focus<input value={profileDraft.focus} onChange={(event) => updateProfileField('focus', event.target.value)} maxLength="180" /></label>
                            <label className="editor-full">Short introduction<textarea value={profileDraft.summary} onChange={(event) => updateProfileField('summary', event.target.value)} rows="3" maxLength="1500" required /></label>
                            <label className="editor-full">About me<textarea value={profileDraft.about} onChange={(event) => updateProfileField('about', event.target.value)} rows="4" maxLength="2500" required /></label>
                          </div>
                        </div>

                        <fieldset className="editor-group">
                          <legend>Work experience</legend>
                          {profileDraft.experience.map((role, index) => (
                            <div className="editor-entry" key={`experience-${index}`}>
                              <div className="editor-grid">
                                <label>Job title<input value={role.role} onChange={(event) => updateProfileItem('experience', index, 'role', event.target.value)} maxLength="120" required /></label>
                                <label>Company<input value={role.company} onChange={(event) => updateProfileItem('experience', index, 'company', event.target.value)} maxLength="120" required /></label>
                                <label>Department<input value={role.department} onChange={(event) => updateProfileItem('experience', index, 'department', event.target.value)} maxLength="120" /></label>
                                <label>From<input value={role.start} onChange={(event) => updateProfileItem('experience', index, 'start', event.target.value)} maxLength="60" required /></label>
                                <label>To<input value={role.end} onChange={(event) => updateProfileItem('experience', index, 'end', event.target.value)} maxLength="60" required /></label>
                                <label className="editor-full">Responsibilities (one per line)<textarea value={role.responsibilities.join('\n')} onChange={(event) => updateProfileItem('experience', index, 'responsibilities', event.target.value.split('\n').map((line) => line.trim()).filter(Boolean))} rows="3" /></label>
                              </div>
                              <button className="media-remove" type="button" onClick={() => removeProfileItem('experience', index)}>Remove role</button>
                            </div>
                          ))}
                          <button className="gallery-secondary" type="button" onClick={() => addProfileItem('experience', { role: '', company: '', department: '', start: '', end: '', responsibilities: [] })}>＋ Add experience</button>
                        </fieldset>

                        <fieldset className="editor-group">
                          <legend>Skills and expertise</legend>
                          {profileDraft.expertise.map((group, index) => (
                            <div className="editor-entry" key={`expertise-${index}`}>
                              <div className="editor-grid">
                                <label>Group name<input value={group.title} onChange={(event) => updateProfileItem('expertise', index, 'title', event.target.value)} maxLength="100" required /></label>
                                <label>Skills (one per line)<textarea value={group.skills.join('\n')} onChange={(event) => updateProfileItem('expertise', index, 'skills', event.target.value.split('\n').map((line) => line.trim()).filter(Boolean))} rows="3" /></label>
                              </div>
                              <button className="media-remove" type="button" onClick={() => removeProfileItem('expertise', index)}>Remove skill group</button>
                            </div>
                          ))}
                          <button className="gallery-secondary" type="button" onClick={() => addProfileItem('expertise', { title: '', skills: [] })}>＋ Add skill group</button>
                        </fieldset>

                        <fieldset className="editor-group">
                          <legend>Education</legend>
                          {profileDraft.education.map((entry, index) => (
                            <div className="editor-entry" key={`education-${index}`}>
                              <div className="editor-grid">
                                <label>Qualification<input value={entry.qualification} onChange={(event) => updateProfileItem('education', index, 'qualification', event.target.value)} maxLength="140" required /></label>
                                <label>Institution<input value={entry.institution} onChange={(event) => updateProfileItem('education', index, 'institution', event.target.value)} maxLength="160" /></label>
                                <label>Status or details<input value={entry.detail} onChange={(event) => updateProfileItem('education', index, 'detail', event.target.value)} maxLength="120" /></label>
                                <label>Year<input value={entry.year} onChange={(event) => updateProfileItem('education', index, 'year', event.target.value)} maxLength="40" /></label>
                              </div>
                              <button className="media-remove" type="button" onClick={() => removeProfileItem('education', index)}>Remove education</button>
                            </div>
                          ))}
                          <button className="gallery-secondary" type="button" onClick={() => addProfileItem('education', { qualification: '', institution: '', detail: '', year: '' })}>＋ Add education</button>
                        </fieldset>

                        <fieldset className="editor-group">
                          <legend>Highlights</legend>
                          {profileDraft.highlights.map((highlight, index) => (
                            <div className="editor-entry" key={`highlight-${index}`}>
                              <div className="editor-grid">
                                <label>Title<input value={highlight.title} onChange={(event) => updateProfileItem('highlights', index, 'title', event.target.value)} maxLength="120" required /></label>
                                <label>Description<textarea value={highlight.description} onChange={(event) => updateProfileItem('highlights', index, 'description', event.target.value)} rows="3" maxLength="700" required /></label>
                              </div>
                              <button className="media-remove" type="button" onClick={() => removeProfileItem('highlights', index)}>Remove highlight</button>
                            </div>
                          ))}
                          <button className="gallery-secondary" type="button" onClick={() => addProfileItem('highlights', { title: '', description: '' })}>＋ Add highlight</button>
                        </fieldset>

                        <div className="editor-actions">
                          <button className="btn primary" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save and publish resume'}</button>
                          <button className="gallery-secondary" type="button" onClick={() => {
                            setProfileDraft(JSON.parse(JSON.stringify(profile)))
                            setEditingProfile(false)
                            setProfileError('')
                          }}>Cancel</button>
                        </div>
                      </form>
                    )}
                  </div>

                  <div className="owner-inbox">
                    <div className="inbox-heading">
                      <div>
                        <span className="eyebrow">Owner area</span>
                        <h3>Contact messages <span>{messages.length}</span></h3>
                      </div>
                      <button className="gallery-secondary" type="button" onClick={refreshMessages}>Refresh inbox</button>
                    </div>
                    {inboxError && <p className="gallery-message" role="alert">{inboxError}</p>}
                    {messages.length > 0 ? (
                      <div className="inbox-list">
                        {messages.map((message) => (
                          <article className="inbox-message" key={message.id}>
                            <div className="inbox-message-meta">
                              <strong>{message.name}</strong>
                              <time dateTime={new Date(message.createdAt).toISOString()}>
                                {new Date(message.createdAt).toLocaleString()}
                              </time>
                            </div>
                            <a href={`mailto:${message.email}`}>{message.email}</a>
                            <p>{message.message}</p>
                            <button className="media-remove" type="button" onClick={() => handleMessageRemove(message.id)}>
                              Delete message
                            </button>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="inbox-empty">No contact messages yet.</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="contact">
          <div className="wrap">
            <div className="contactbox">
              <div>
                <h3>Let&apos;s Connect</h3>
                <p>Send a message about a professional opportunity or collaboration.</p>
                <p><a href={`mailto:${profile.email}`}>{profile.email}</a> · <a href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`}>{profile.phone}</a></p>
              </div>
              <a className="btn primary" href={`mailto:${profile.email}`}>Email Me</a>
            </div>
            <form className="contact-form" onSubmit={handleContactSubmit}>
              <label>
                Your name
                <input name="name" type="text" autoComplete="name" maxLength="120" required />
              </label>
              <label>
                Email address
                <input name="email" type="email" autoComplete="email" maxLength="254" required />
              </label>
              <label>
                Message
                <textarea name="message" rows="5" minLength="10" maxLength="5000" required></textarea>
              </label>
              <button className="btn primary" type="submit" disabled={contactStatus === 'sending'}>
                {contactStatus === 'sending' ? 'Sending…' : 'Send message'}
              </button>
              {contactStatus === 'sent' && <p className="contact-success" role="status">Thanks — your message has been sent.</p>}
              {contactError && <p className="gallery-message" role="alert">{contactError}</p>}
            </form>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap foot">
          <span>© {new Date().getFullYear()} {profile.name}. All rights reserved.</span>
          <span>Professional Resume &amp; Portfolio</span>
        </div>
      </footer>
      {scrollProgress > 0.08 && (
        <button className="back-to-top" type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top">
          ↑
        </button>
      )}
      <a className="floating-call" href={`tel:${profile.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${profile.name}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.1 3.8 9.3 7a1.6 1.6 0 0 1-.2 2l-1.2 1.2a14 14 0 0 0 5.9 5.9l1.2-1.2a1.6 1.6 0 0 1 2-.2l3.2 2.2a1.6 1.6 0 0 1 .5 2l-.8 1.5a2 2 0 0 1-2 1c-8.3-1-14.8-7.5-15.8-15.8a2 2 0 0 1 1-2l1.5-.8a1.6 1.6 0 0 1 2 .5Z" />
        </svg>
      </a>
      <a
        className="floating-whatsapp"
        href={`https://wa.me/${whatsappNumber}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Chat with ${profile.name} on WhatsApp`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.2 11.7a8.1 8.1 0 0 1-12 7.1l-4.4 1.1 1.2-4.2a8.1 8.1 0 1 1 15.2-4Z" />
          <path d="M9 8.1c.2-.4.4-.4.7-.4h.4c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .6.4.7 1.1 1.4 1.8 1.8.2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.6-.1l1.5.7c.3.1.4.3.4.5 0 .4-.2 1.1-.6 1.4-.4.4-1 .6-1.6.5-1-.1-2.2-.7-3.4-1.8-1.3-1.2-2.1-2.7-2.3-3.7-.2-.7.1-1.4.7-1.9Z" />
        </svg>
      </a>
      {selectedMedia && (
        <div className="media-lightbox" role="dialog" aria-modal="true" aria-label={selectedMedia.name} onClick={(event) => {
          if (event.target === event.currentTarget) setSelectedMedia(null)
        }}>
          <button className="lightbox-close" type="button" onClick={() => setSelectedMedia(null)} aria-label="Close preview">×</button>
          {selectedMedia.type.startsWith('video/') ? (
            <video src={selectedMedia.url} controls autoPlay />
          ) : (
            <img src={selectedMedia.url} alt={selectedMedia.name} />
          )}
          <p>{selectedMedia.name}</p>
        </div>
      )}
    </div>
  )
}

export default App
