import 'dotenv/config'
import express from 'express'
import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import multer from 'multer'
import Database from 'better-sqlite3'
import { fileTypeFromFile } from 'file-type'
import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import process from 'node:process'
import { promisify } from 'node:util'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, promises as fs } from 'node:fs'

const scrypt = promisify(scryptCallback)
const rootDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dataDirectory = join(rootDirectory, 'server', 'data')
const temporaryDirectory = join(dataDirectory, 'temporary-uploads')
const uploadsDirectory = join(rootDirectory, 'uploads')
const buildDirectory = join(rootDirectory, 'dist')
const databasePath = join(dataDirectory, 'portfolio.sqlite')
const port = Number(process.env.PORT || 3001)
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000
const cookieName = 'portfolio_owner'
const allowedTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
])
const defaultProfile = {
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

await fs.mkdir(temporaryDirectory, { recursive: true })
await fs.mkdir(uploadsDirectory, { recursive: true })

if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length < 12) {
  throw new Error('ADMIN_PASSWORD must be at least 12 characters long.')
}

if (!process.env.ADMIN_PASSWORD) {
  console.warn('ADMIN_PASSWORD is not configured. Owner login is disabled until it is set.')
}

const database = new Database(databasePath)
database.pragma('journal_mode = WAL')
database.pragma('foreign_keys = ON')
database.exec(`
  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL UNIQUE,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS owner_sessions (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS portfolio_profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`)
database.prepare(`
  INSERT OR IGNORE INTO portfolio_profile (id, data, updated_at)
  VALUES (1, ?, ?)
`).run(JSON.stringify(defaultProfile), Date.now())

function validateProfile(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Resume data must be an object.')
  }

  function text(value, field, maxLength, required = true) {
    if (typeof value !== 'string') throw new Error(`${field} must be text.`)
    const trimmed = value.trim()
    if (required && !trimmed) throw new Error(`${field} is required.`)
    if (trimmed.length > maxLength) throw new Error(`${field} must be at most ${maxLength} characters.`)
    return trimmed
  }

  function list(value, field, maxItems, mapper) {
    if (!Array.isArray(value) || value.length > maxItems) {
      throw new Error(`${field} must contain no more than ${maxItems} items.`)
    }
    return value.map(mapper)
  }

  const email = text(input.email, 'Email', 254)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter a valid email address.')
  }

  return {
    name: text(input.name, 'Name', 100),
    title: text(input.title, 'Job title', 120),
    location: text(input.location, 'Location', 120, false),
    email,
    phone: text(input.phone, 'Phone', 40, false),
    whatsapp: text(input.whatsapp, 'WhatsApp number', 40, false),
    experienceYears: text(input.experienceYears, 'Experience', 50, false),
    focus: text(input.focus, 'Professional focus', 180, false),
    summary: text(input.summary, 'Professional summary', 1500),
    about: text(input.about, 'About profile', 2500),
    expertise: list(input.expertise, 'Expertise groups', 16, (group) => {
      if (!group || typeof group !== 'object') throw new Error('Each expertise group must be an object.')
      return {
        title: text(group.title, 'Expertise title', 100),
        skills: list(group.skills, 'Skills', 24, (skill) => text(skill, 'Skill', 100)),
      }
    }),
    experience: list(input.experience, 'Experience', 20, (role) => {
      if (!role || typeof role !== 'object') throw new Error('Each experience entry must be an object.')
      return {
        role: text(role.role, 'Role', 120),
        company: text(role.company, 'Company', 120),
        department: text(role.department, 'Department', 120, false),
        start: text(role.start, 'Start date', 60),
        end: text(role.end, 'End date', 60),
        responsibilities: list(role.responsibilities, 'Responsibilities', 12, (item) => text(item, 'Responsibility', 500)),
      }
    }),
    highlights: list(input.highlights, 'Highlights', 16, (highlight) => {
      if (!highlight || typeof highlight !== 'object') throw new Error('Each highlight must be an object.')
      return {
        title: text(highlight.title, 'Highlight title', 120),
        description: text(highlight.description, 'Highlight description', 700),
      }
    }),
    education: list(input.education, 'Education', 20, (entry) => {
      if (!entry || typeof entry !== 'object') throw new Error('Each education entry must be an object.')
      return {
        qualification: text(entry.qualification, 'Qualification', 140),
        institution: text(entry.institution, 'Institution', 160, false),
        detail: text(entry.detail, 'Education detail', 120, false),
        year: text(entry.year, 'Education year', 40, false),
      }
    }),
  }
}

const app = express()
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false)
app.disable('x-powered-by')
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      mediaSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
}))
app.use(express.json({ limit: '100kb' }))

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function readCookie(request, name) {
  const prefix = `${name}=`
  const cookie = (request.headers.cookie || '')
    .split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith(prefix))

  return cookie ? cookie.slice(prefix.length) : ''
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge,
  }
}

function requireSameOrigin(request, response, next) {
  const origin = request.get('origin')
  if (!origin) {
    return response.status(403).json({ error: 'A same-origin request is required.' })
  }

  let parsedOrigin
  try {
    parsedOrigin = new URL(origin).origin
  } catch {
    return response.status(403).json({ error: 'The request origin is invalid.' })
  }

  const expectedOrigin = `${request.protocol}://${request.get('host')}`
  const viteDevelopmentOrigins = process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://127.0.0.1:5173']

  if (parsedOrigin !== expectedOrigin && !viteDevelopmentOrigins.includes(parsedOrigin)) {
    return response.status(403).json({ error: 'The request origin is not allowed.' })
  }

  return next()
}

function findSession(request) {
  const token = readCookie(request, cookieName)
  if (!token) return null

  const tokenHash = hashToken(token)
  const session = database
    .prepare('SELECT expires_at FROM owner_sessions WHERE token_hash = ?')
    .get(tokenHash)

  if (!session || session.expires_at <= Date.now()) {
    if (session) {
      database.prepare('DELETE FROM owner_sessions WHERE token_hash = ?').run(tokenHash)
    }
    return null
  }

  return { tokenHash }
}

function requireOwner(request, response, next) {
  const session = findSession(request)
  if (!session) {
    return response.status(401).json({ error: 'Owner sign-in is required.' })
  }
  request.ownerSession = session
  return next()
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
})

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages were sent. Please try again later.' },
})

const uploader = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => callback(null, temporaryDirectory),
    filename: (_request, _file, callback) => callback(null, randomUUID()),
  }),
  limits: {
    fileSize: 100 * 1024 * 1024,
    files: 12,
  },
  fileFilter: (_request, file, callback) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      return callback(null, true)
    }
    return callback(new Error('Only photo and video files can be uploaded.'))
  },
}).array('media', 12)

async function removeTemporaryFiles(files) {
  const results = await Promise.allSettled(files.map((file) => fs.rm(file.path, { force: true })))
  results.forEach((result) => {
    if (result.status === 'rejected') {
      console.error('Could not remove a temporary upload:', result.reason)
    }
  })
}

function publicMedia(row) {
  return {
    id: row.id,
    name: row.original_name,
    type: row.mime_type,
    size: row.file_size,
    createdAt: row.created_at,
    url: `/uploads/${encodeURIComponent(row.file_name)}`,
  }
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' })
})

app.get('/api/profile', (_request, response) => {
  const row = database.prepare('SELECT data FROM portfolio_profile WHERE id = 1').get()
  response.json({ profile: JSON.parse(row.data) })
})

app.put('/api/profile', requireSameOrigin, requireOwner, (request, response) => {
  let profile
  try {
    profile = validateProfile(request.body)
  } catch (error) {
    return response.status(400).json({ error: error.message })
  }

  database.prepare(`
    UPDATE portfolio_profile SET data = ?, updated_at = ? WHERE id = 1
  `).run(JSON.stringify(profile), Date.now())
  return response.json({ profile })
})

app.get('/api/media', (_request, response) => {
  const rows = database.prepare(`
    SELECT id, file_name, original_name, mime_type, file_size, created_at
    FROM media
    ORDER BY created_at DESC
  `).all()

  response.json({ media: rows.map(publicMedia) })
})

app.get('/api/auth/session', (request, response) => {
  response.json({ authenticated: Boolean(findSession(request)) })
})

app.post('/api/auth/login', requireSameOrigin, loginLimiter, async (request, response, next) => {
  try {
    if (!process.env.ADMIN_PASSWORD) {
      return response.status(503).json({ error: 'Owner login is not configured on the server.' })
    }

    const password = typeof request.body.password === 'string' ? request.body.password : ''
    const salt = process.env.ADMIN_PASSWORD_SALT || 'chandan-portfolio-owner'
    const expected = await scrypt(process.env.ADMIN_PASSWORD, salt, 64)
    const received = await scrypt(password, salt, 64)
    if (!timingSafeEqual(expected, received)) {
      return response.status(401).json({ error: 'Incorrect password.' })
    }

    const token = randomBytes(32).toString('base64url')
    const tokenHash = hashToken(token)
    const expiresAt = Date.now() + sessionLifetimeMs

    database.prepare('DELETE FROM owner_sessions WHERE expires_at <= ?').run(Date.now())
    database.prepare('INSERT INTO owner_sessions (token_hash, expires_at) VALUES (?, ?)').run(tokenHash, expiresAt)
    response.cookie(cookieName, token, cookieOptions(sessionLifetimeMs))
    return response.json({ authenticated: true })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/auth/logout', requireSameOrigin, (request, response) => {
  const session = findSession(request)
  if (session) {
    database.prepare('DELETE FROM owner_sessions WHERE token_hash = ?').run(session.tokenHash)
  }
  response.clearCookie(cookieName, cookieOptions(0))
  response.json({ authenticated: false })
})

app.post('/api/media', requireSameOrigin, requireOwner, (request, response, next) => {
  uploader(request, response, async (uploadError) => {
    if (uploadError) {
      const status = uploadError.code === 'LIMIT_FILE_SIZE'
        ? 413
        : uploadError instanceof multer.MulterError ? 400 : 415
      return response.status(status).json({ error: uploadError.message })
    }

    const files = request.files || []
    if (files.length === 0) {
      return response.status(400).json({ error: 'Choose at least one photo or video to upload.' })
    }

    const movedPaths = []
    try {
      const storedItems = []
      const verifiedFiles = []
      for (const file of files) {
        const detectedType = await fileTypeFromFile(file.path)
        if (!detectedType || !allowedTypes.has(detectedType.mime)) {
          await removeTemporaryFiles(files)
          return response.status(415).json({ error: `${file.originalname} is not a supported photo or video.` })
        }
        verifiedFiles.push({ file, detectedType })
      }

      for (const { file, detectedType } of verifiedFiles) {
        const id = randomUUID()
        const fileName = `${id}.${detectedType.ext}`
        const finalPath = join(uploadsDirectory, fileName)
        await fs.rename(file.path, finalPath)
        movedPaths.push(finalPath)

        const baseName = file.originalname
          .replace(/\\/g, '/')
          .split('/')
          .pop()
        const originalName = Array.from(baseName)
          .filter((character) => {
            const code = character.charCodeAt(0)
            return code >= 32 && code !== 127
          })
          .join('')
          .trim()
          .slice(0, 180) || 'media'

        storedItems.push({
          id,
          file_name: fileName,
          original_name: originalName,
          mime_type: detectedType.mime,
          file_size: file.size,
          created_at: Date.now(),
        })
      }

      const insert = database.prepare(`
        INSERT INTO media (id, file_name, original_name, mime_type, file_size, created_at)
        VALUES (@id, @file_name, @original_name, @mime_type, @file_size, @created_at)
      `)
      database.transaction((items) => items.forEach((item) => insert.run(item)))(storedItems)
      return response.status(201).json({ media: storedItems.map(publicMedia) })
    } catch (error) {
      await Promise.allSettled(movedPaths.map((filePath) => fs.rm(filePath, { force: true })))
      await removeTemporaryFiles(files)
      return next(error)
    }
  })
})

app.delete('/api/media/:id', requireSameOrigin, requireOwner, async (request, response, next) => {
  try {
    const item = database.prepare('SELECT id, file_name FROM media WHERE id = ?').get(request.params.id)
    if (!item) {
      return response.status(404).json({ error: 'Media item was not found.' })
    }

    const filePath = join(uploadsDirectory, item.file_name)
    try {
      await fs.unlink(filePath)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }

    database.prepare('DELETE FROM media WHERE id = ?').run(item.id)
    return response.json({ deleted: true })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/contact', requireSameOrigin, contactLimiter, (request, response) => {
  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const email = typeof request.body.email === 'string' ? request.body.email.trim() : ''
  const message = typeof request.body.message === 'string' ? request.body.message.trim() : ''

  if (name.length < 2 || name.length > 120) {
    return response.status(400).json({ error: 'Name must be between 2 and 120 characters.' })
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return response.status(400).json({ error: 'Enter a valid email address.' })
  }
  if (message.length < 10 || message.length > 5000) {
    return response.status(400).json({ error: 'Message must be between 10 and 5,000 characters.' })
  }

  const id = randomUUID()
  const createdAt = Date.now()
  database.transaction(() => {
    database.prepare(`
      INSERT INTO contact_messages (id, name, email, message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, name, email, message, createdAt)
    database.prepare(`
      DELETE FROM contact_messages
      WHERE id NOT IN (
        SELECT id FROM contact_messages ORDER BY created_at DESC LIMIT 500
      )
    `).run()
  })()

  return response.status(201).json({ sent: true })
})

app.get('/api/admin/messages', requireOwner, (_request, response) => {
  const messages = database.prepare(`
    SELECT id, name, email, message, created_at
    FROM contact_messages
    ORDER BY created_at DESC
    LIMIT 200
  `).all().map((message) => ({
    id: message.id,
    name: message.name,
    email: message.email,
    message: message.message,
    createdAt: message.created_at,
  }))

  response.json({ messages })
})

app.delete('/api/admin/messages/:id', requireSameOrigin, requireOwner, (request, response) => {
  const result = database.prepare('DELETE FROM contact_messages WHERE id = ?').run(request.params.id)
  if (result.changes === 0) {
    return response.status(404).json({ error: 'Contact message was not found.' })
  }
  return response.json({ deleted: true })
})

app.use('/uploads', express.static(uploadsDirectory, {
  fallthrough: false,
  index: false,
  maxAge: '1 hour',
  setHeaders: (response) => response.setHeader('X-Content-Type-Options', 'nosniff'),
}))

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route was not found.' })
})

if (existsSync(join(buildDirectory, 'index.html'))) {
  app.use(express.static(buildDirectory))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/') || request.path.startsWith('/uploads/')) {
      return next()
    }
    return response.sendFile(join(buildDirectory, 'index.html'))
  })
}

app.use((error, _request, response, next) => {
  console.error(error)
  if (response.headersSent) return next(error)
  response.status(500).json({ error: 'An unexpected server error occurred.' })
})

const server = app.listen(port, () => {
  console.log(`Portfolio server listening on http://localhost:${port}`)
})

function shutdown() {
  server.close(() => {
    database.close()
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
