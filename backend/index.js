require('dotenv').config();

// CRUD sal


const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({});

const express = require('express');
const cors = require('cors');

const PDFDocument = require('pdfkit');

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const cron = require('node-cron');

const app = express();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
});

async function sendUpcomingReservationReminderEmail(reservation) {
  const recipientEmail = reservation.user?.email;

  if (!recipientEmail || !recipientEmail.includes('@')) {
    console.log(
      `Pominięto przypomnienie dla rezerwacji ${reservation.id}: brak poprawnego adresu e-mail.`
    );
    return false;
  }

  const startDate = new Date(reservation.startTime).toLocaleString('pl-PL');
  const endDate = new Date(reservation.endTime).toLocaleString('pl-PL');

  await transporter.sendMail({
    from: `"System rezerwacji sal" <${process.env.EMAIL_USER}>`,
    to: recipientEmail,
    subject: `Przypomnienie: rezerwacja sali ${reservation.room.roomNumber} za 10 minut`,
    text: `
Dzień dobry ${reservation.user.name},

Przypominamy, że za około 10 minut rozpoczyna się Twoja rezerwacja sali.

Sala: ${reservation.room.name} (${reservation.room.roomNumber})
Termin od: ${startDate}
Termin do: ${endDate}
Cel rezerwacji: ${reservation.title}

System rezerwacji sal
    `,
    html: `
      <h2>Przypomnienie o rezerwacji sali</h2>
      <p>Dzień dobry <strong>${reservation.user.name}</strong>,</p>
      <p>Za około <strong>10 minut</strong> rozpoczyna się Twoja rezerwacja.</p>
      <ul>
        <li><strong>Sala:</strong> ${reservation.room.name} (${reservation.room.roomNumber})</li>
        <li><strong>Termin od:</strong> ${startDate}</li>
        <li><strong>Termin do:</strong> ${endDate}</li>
        <li><strong>Cel rezerwacji:</strong> ${reservation.title}</li>
      </ul>
      <p>System rezerwacji sal</p>
    `
  });

  return true;
}

async function sendReservationCreatedEmail(reservation) {
  const recipientEmail = reservation.user?.email;

  if (!recipientEmail || !recipientEmail.includes('@')) {
    console.log('Pominięto e-mail: użytkownik nie ma poprawnego adresu e-mail.');
    return;
  }

  const startDate = new Date(reservation.startTime).toLocaleString('pl-PL');
  const endDate = new Date(reservation.endTime).toLocaleString('pl-PL');

  await transporter.sendMail({
    from: `"System rezerwacji sal" <${process.env.EMAIL_USER}>`,
    to: recipientEmail,
    subject: `Potwierdzenie rezerwacji sali ${reservation.room.roomNumber}`,
    text: `
Dzień dobry ${reservation.user.name},

Twoja rezerwacja została potwierdzona.

Sala: ${reservation.room.name} (${reservation.room.roomNumber})
Termin od: ${startDate}
Termin do: ${endDate}
Cel rezerwacji: ${reservation.title}
Status: ${reservation.status}

System rezerwacji sal
    `,
    html: `
      <h2>Potwierdzenie rezerwacji sali</h2>
      <p>Dzień dobry <strong>${reservation.user.name}</strong>,</p>
      <p>Twoja rezerwacja została potwierdzona.</p>
      <ul>
        <li><strong>Sala:</strong> ${reservation.room.name} (${reservation.room.roomNumber})</li>
        <li><strong>Termin od:</strong> ${startDate}</li>
        <li><strong>Termin do:</strong> ${endDate}</li>
        <li><strong>Cel rezerwacji:</strong> ${reservation.title}</li>
        <li><strong>Status:</strong> ${reservation.status}</li>
      </ul>
      <p>System rezerwacji sal</p>
    `
  });

  return true;

}

// Automatyczne przypomnienia o rezerwacjach rozpoczynających się za około 10 minut
// Automatyczne przypomnienia o rezerwacjach rozpoczynających się w ciągu 10 minut
cron.schedule('* * * * *', async () => {
  try {
    const now = new Date();
    const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

    const upcomingReservations = await prisma.reservation.findMany({
      where: {
        status: {
          not: 'Anulowana'
        },
        reminderSent: false,
        startTime: {
          gt: now,
          lte: tenMinutesFromNow
        }
      },
      include: {
        room: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    console.log(
      `Sprawdzanie przypomnień: znaleziono ${upcomingReservations.length} rezerwacji.`
    );

    for (const reservation of upcomingReservations) {
      try {
        const emailSent =
          await sendUpcomingReservationReminderEmail(reservation);

        if (emailSent) {
          await prisma.reservation.update({
            where: {
              id: reservation.id
            },
            data: {
              reminderSent: true
            }
          });

          console.log(
            `Wysłano przypomnienie dla rezerwacji ${reservation.id}.`
          );
        }
      } catch (emailError) {
        console.error(
          `Nie udało się wysłać przypomnienia dla rezerwacji ${reservation.id}:`,
          emailError
        );
      }
    }
  } catch (error) {
    console.error('Błąd automatycznego sprawdzania przypomnień:', error);
  }
});


app.use(cors());
app.use(express.json());


//token
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      error: 'Brak tokena autoryzacyjnego'
    });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: 'Nieprawidłowy format tokena'
    });
  }

  try {
    const decoded = jwt.verify(token, 'secret_key_do_zmiany');

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Token jest nieprawidłowy lub wygasł'
    });
  }
}
//SPRAWDZENIE RÓL
function requireAdmin(req, res, next) {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      error: 'Brak uprawnień administratora'
    });
  }

  next();
}

// testowy endpoint
app.get('/', (req, res) => {
  res.send('Backend działa 🚀');
});

// tymczasowy endpoint testowy
app.get('/api/rooms', async (req, res) => {
  try {
    const rooms = await prisma.room.findMany();
    res.json(rooms);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd pobierania sal' });
  }
});

// zapis sali do bazy
app.post('/api/rooms', verifyToken, requireAdmin, async (req, res) => {
  try {
    const {
      name,
      roomNumber,
      building,
      floor,
      capacity,
      type,
      equipment,
      status,
      maxReservationHours
    } = req.body;

    const newRoom = await prisma.room.create({
      data: {
        name,
        roomNumber,
        building,
        floor,
        capacity,
        type,
        equipment,
        status,
        maxReservationHours: Number(maxReservationHours) || 4
      }
    });

    res.status(201).json(newRoom);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd dodawania sali' });
  }
});


//szuaknie sali po id
app.get('/api/rooms/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const room = await prisma.room.findUnique({
      where: { id }
    });

    if (!room) {
      return res.status(404).json({ error: 'Sala nie znaleziona' });
    }

    res.json(room);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd pobierania sali' });
  }
});


//usuwanie
app.delete('/api/rooms/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    await prisma.room.delete({
      where: { id }
    });

    res.json({ message: 'Sala została usunięta' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd usuwania sali' });
  }
});

// edycja sali
app.put('/api/rooms/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const {
      name,
      roomNumber,
      building,
      floor,
      capacity,
      type,
      equipment,
      status,
      maxReservationHours
    } = req.body;

    const updatedRoom = await prisma.room.update({
      where: { id },
      data: {
        name,
        roomNumber,
        building,
        floor,
        capacity,
        type,
        equipment,
        status,
        maxReservationHours: Number(maxReservationHours) || 4
      }
    });

    res.json(updatedRoom);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd edycji sali' });
  }
});


//lista sal
app.get('/api/rooms/export/pdf', async (req, res) => {
  try {
    const rooms = await prisma.room.findMany();

    const doc = new PDFDocument();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=rooms.pdf'
    );

    doc.pipe(res);

    doc.fontSize(20).text('Lista sal', {
      align: 'center'
    });

    doc.moveDown();


//pdf
rooms.forEach((room) => {
  doc
    .fontSize(12)
    .text(
      `
Nazwa: ${room.name}
Numer sali: ${room.roomNumber}
Budynek: ${room.building}
Piętro: ${room.floor}
Pojemność: ${room.capacity}
Typ: ${room.type}
Wyposażenie: ${room.equipment}
Status: ${room.status}
      `
    );

  doc.moveDown();
});

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd generowania PDF'
    });
  }
});


//rezerwacje
app.post('/api/reservations', verifyToken, async (req, res) => {
  try {
    const { title, startTime, endTime, status, roomId } = req.body;

    if (!title || !startTime || !endTime || !roomId) {
      return res.status(400).json({
        error: 'Uzupełnij wszystkie wymagane dane rezerwacji'
      });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    const selectedRoomId = Number(roomId);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        error: 'Podaj poprawną datę i godzinę rezerwacji'
      });
    }

    if (start >= end) {
      return res.status(400).json({
        error: 'Godzina zakończenia musi być późniejsza niż rozpoczęcia'
      });
    }

    const room = await prisma.room.findUnique({
      where: {
        id: selectedRoomId
      }
    });

    if (!room) {
      return res.status(404).json({
        error: 'Wybrana sala nie istnieje'
      });
    }
    
const reservationDurationHours =
  (end.getTime() - start.getTime()) / (1000 * 60 * 60);

if (reservationDurationHours > room.maxReservationHours) {
  return res.status(400).json({
    error: `Maksymalny czas rezerwacji sali ${room.roomNumber} to ${room.maxReservationHours} godz.`
  });
}

    const existingReservation = await prisma.reservation.findFirst({
      where: {
        roomId: selectedRoomId,
        status: {
          not: 'Anulowana'
        },
        AND: [
          {
            startTime: {
              lt: end
            }
          },
          {
            endTime: {
              gt: start
            }
          }
        ]
      }
    });

    if (existingReservation) {
      return res.status(400).json({
        error: 'Sala jest już zarezerwowana w tym terminie'
      });
    }

const reservation = await prisma.reservation.create({
  data: {
    title,
    startTime: start,
    endTime: end,
    status: status || 'Aktywna',
    roomId: selectedRoomId,
    userId: req.user.userId
  },
  include: {
    room: true,
    user: {
      select: {
        id: true,
        name: true,
        email: true
      }
    }
  }
});

try {
  await sendReservationCreatedEmail(reservation);
} catch (emailError) {
  console.error('Rezerwacja zapisana, ale nie udało się wysłać potwierdzenia:', emailError);
}

res.status(201).json(reservation);

  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd tworzenia rezerwacji'
    });
  }
});


//pobieranie rezewrwacji sal
app.get('/api/reservations', async (req, res) => {
  try {

const reservations = await prisma.reservation.findMany({
  include: {
    room: true,
    user: {
      select: {
        id: true,
        name: true
      }
    }
  }
});

    res.json(reservations);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd pobierania rezerwacji' });
  }
});


// rezerwacje konkretnej sali 

app.get('/api/rooms/:id/reservations', async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const reservations = await prisma.reservation.findMany({
      where: {
        roomId: id
      },
      include: {
        room: true
      }
    });

    res.json(reservations);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd pobierania rezerwacji sali'
    });
  }
});


//rejestracja
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        error: 'Wypełnij wszystkie wymagane pola'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Hasło musi mieć minimum 6 znaków'
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({
        error: 'Użytkownik o takim emailu już istnieje'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'USER'
      }
    });

    res.status(201).json({
      message: 'Użytkownik został zarejestrowany',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd rejestracji użytkownika'
    });
  }
});


//logowanie
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Podaj email i hasło'
      });
    }

    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(401).json({
        error: 'Nieprawidłowy email lub hasło'
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Nieprawidłowy email lub hasło'
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      'secret_key_do_zmiany',
      {
        expiresIn: '1h'
      }
    );

    res.json({
      message: 'Logowanie zakończone sukcesem',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd logowania'
    });
  }
});

//token
app.get('/api/auth/me', verifyToken, async (req, res) => {
  res.json({
    message: 'Token poprawny',
    user: req.user
  });
});

// Pobieranie rezerwacji zalogowanego użytkownika
app.get('/api/my-reservations', verifyToken, async (req, res) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: {
        userId: req.user.userId
      },
      include: {
        room: true
      },
      orderBy: {
        startTime: 'asc'
      }
    });

    res.json(reservations);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd pobierania rezerwacji użytkownika'
    });
  }
});

// Anulowanie własnej rezerwacji przed jej rozpoczęciem
app.patch('/api/my-reservations/:id/cancel', verifyToken, async (req, res) => {
  try {
    const reservationId = Number(req.params.id);

    if (Number.isNaN(reservationId)) {
      return res.status(400).json({
        error: 'Nieprawidłowe ID rezerwacji'
      });
    }

    const reservation = await prisma.reservation.findFirst({
      where: {
        id: reservationId,
        userId: req.user.userId
      },
      include: {
        room: true
      }
    });

    if (!reservation) {
      return res.status(404).json({
        error: 'Rezerwacja nie została znaleziona lub nie należy do Ciebie'
      });
    }

    if (reservation.status === 'Anulowana') {
      return res.status(400).json({
        error: 'Ta rezerwacja została już anulowana'
      });
    }

    if (new Date(reservation.startTime) <= new Date()) {
      return res.status(400).json({
        error: 'Nie można anulować rezerwacji, która już się rozpoczęła'
      });
    }

    const cancelledReservation = await prisma.reservation.update({
      where: {
        id: reservationId
      },
      data: {
        status: 'Anulowana'
      },
      include: {
        room: true
      }
    });

    res.json({
      message: 'Rezerwacja została anulowana',
      reservation: cancelledReservation
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd anulowania rezerwacji'
    });
  }
});

// Tymczasowy test wysyłania wiadomości e-mail
app.get('/api/email/test', async (req, res) => {
  try {
    await transporter.verify();

    const info = await transporter.sendMail({
      from: `"System rezerwacji sal" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      subject: 'Test wysyłania e-maili - System rezerwacji sal',
      text: 'Wysyłanie wiadomości z aplikacji działa poprawnie.'
    });

    res.json({
      message: 'Testowy e-mail został wysłany',
      messageId: info.messageId
    });
  } catch (error) {
    console.error('Błąd wysyłania e-maila:', error);

    res.status(500).json({
      error: 'Nie udało się wysłać testowego e-maila'
    });
  }
});

// Harmonogram rezerwacji konkretnej sali dla wybranego dnia
app.get('/api/schedule', async (req, res) => {
  try {
    const { roomId, date } = req.query;

    if (!roomId || !date) {
      return res.status(400).json({
        error: 'Podaj roomId oraz date'
      });
    }

    const selectedRoomId = Number(roomId);

    if (Number.isNaN(selectedRoomId)) {
      return res.status(400).json({
        error: 'Nieprawidłowe ID sali'
      });
    }

    const dayStart = new Date(`${date}T00:00:00`);
    const dayEnd = new Date(`${date}T23:59:59`);

    const reservations = await prisma.reservation.findMany({
      where: {
        roomId: selectedRoomId,
        status: {
          not: 'Anulowana'
        },
        startTime: {
          gte: dayStart,
          lte: dayEnd
        }
      },
      include: {
        room: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: {
        startTime: 'asc'
      }
    });

    res.json(reservations);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd pobierania harmonogramu'
    });
  }
});

// Import przykładowego planu zajęć uczelni jako rezerwacje systemowe
app.post('/api/schedule/import', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { classes } = req.body;

    if (!Array.isArray(classes) || classes.length === 0) {
      return res.status(400).json({
        error: 'Przekaż listę zajęć w polu classes'
      });
    }

    const importedClasses = [];
    const skippedClasses = [];

    for (const classItem of classes) {
      const { title, roomNumber, date, startTime, endTime } = classItem;

      if (!title || !roomNumber || !date || !startTime || !endTime) {
        skippedClasses.push({
          classItem,
          reason: 'Brak wymaganych danych'
        });
        continue;
      }

      const room = await prisma.room.findFirst({
        where: {
          roomNumber
        }
      });

      if (!room) {
        skippedClasses.push({
          classItem,
          reason: `Nie znaleziono sali ${roomNumber}`
        });
        continue;
      }

      const start = new Date(`${date}T${startTime}:00`);
      const end = new Date(`${date}T${endTime}:00`);

      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        skippedClasses.push({
          classItem,
          reason: 'Nieprawidłowa data lub godzina'
        });
        continue;
      }

      if (start >= end) {
        skippedClasses.push({
          classItem,
          reason: 'Godzina zakończenia musi być późniejsza niż rozpoczęcia'
        });
        continue;
      }

      const existingReservation = await prisma.reservation.findFirst({
        where: {
          roomId: room.id,
          status: {
            not: 'Anulowana'
          },
          AND: [
            {
              startTime: {
                lt: end
              }
            },
            {
              endTime: {
                gt: start
              }
            }
          ]
        }
      });

      if (existingReservation) {
        skippedClasses.push({
          classItem,
          reason: `Sala ${roomNumber} jest już zajęta w tym terminie`
        });
        continue;
      }

      const reservation = await prisma.reservation.create({
        data: {
          title: `Plan zajęć: ${title}`,
          startTime: start,
          endTime: end,
          status: 'Aktywna',
          roomId: room.id,
          userId: null
        },
        include: {
          room: true
        }
      });

      importedClasses.push(reservation);
    }

    res.status(201).json({
      message: 'Import planu zajęć zakończony',
      importedCount: importedClasses.length,
      skippedCount: skippedClasses.length,
      importedClasses,
      skippedClasses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd importu planu zajęć'
    });
  }
});

// Wyszukiwanie dostępnych sal według terminu, pojemności, budynku i wyposażenia
app.get('/api/rooms/available/search', async (req, res) => {
  try {
    const { date, startTime, endTime, building, capacity, equipment } = req.query;

    if (!date || !startTime || !endTime) {
      return res.status(400).json({
        error: 'Podaj datę, godzinę rozpoczęcia i godzinę zakończenia'
      });
    }

    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        error: 'Nieprawidłowa data lub godzina'
      });
    }

    if (start >= end) {
      return res.status(400).json({
        error: 'Godzina zakończenia musi być późniejsza niż rozpoczęcia'
      });
    }

    const roomFilters = {};

    if (building && building !== 'all') {
      roomFilters.building = building;
    }

    if (capacity) {
      roomFilters.capacity = {
        gte: Number(capacity)
      };
    }

    if (equipment) {
      const equipmentList = equipment
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      if (equipmentList.length > 0) {
        roomFilters.AND = equipmentList.map((item) => ({
          equipment: {
            contains: item,
            mode: 'insensitive'
          }
        }));
      }
    }

    const rooms = await prisma.room.findMany({
      where: roomFilters,
      orderBy: {
        roomNumber: 'asc'
      }
    });

    const availableRooms = [];

    for (const room of rooms) {
      const conflictingReservation = await prisma.reservation.findFirst({
        where: {
          roomId: room.id,
          status: {
            not: 'Anulowana'
          },
          AND: [
            {
              startTime: {
                lt: end
              }
            },
            {
              endTime: {
                gt: start
              }
            }
          ]
        }
      });

      if (!conflictingReservation) {
        availableRooms.push(room);
      }
    }

    res.json(availableRooms);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd wyszukiwania dostępnych sal'
    });
  }
});

// Raport wykorzystania sal
// Raport wykorzystania sal
app.get('/api/reports/rooms-usage', verifyToken, requireAdmin, async (req, res) => {
  try {
    const now = new Date();

    const rooms = await prisma.room.findMany({
      include: {
        reservations: true
      },
      orderBy: {
        roomNumber: 'asc'
      }
    });

    const report = rooms.map((room) => {
      const totalReservations = room.reservations.length;

      const upcomingReservations = room.reservations.filter(
        (reservation) =>
          reservation.status !== 'Anulowana' &&
          new Date(reservation.startTime) > now
      ).length;

      const finishedReservations = room.reservations.filter(
        (reservation) =>
          reservation.status !== 'Anulowana' &&
          new Date(reservation.endTime) <= now
      ).length;

      const cancelledReservations = room.reservations.filter(
        (reservation) => reservation.status === 'Anulowana'
      ).length;

      return {
        roomId: room.id,
        roomNumber: room.roomNumber,
        roomName: room.name,
        building: room.building,
        capacity: room.capacity,
        totalReservations,
        upcomingReservations,
        finishedReservations,
        cancelledReservations
      };
    });

    res.json(report);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd generowania raportu wykorzystania sal'
    });
  }
});

// Tymczasowy endpoint do uzupełnienia bazy online danymi startowymi
app.get('/api/seed-online/julka-secret-2026', async (req, res) => {
  try {
    const roomsData = [
      {
        roomNumber: 'P-21',
        name: 'Sala ćwiczeniowa P-21',
        building: 'P',
        floor: 2,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-22',
        name: 'Sala ćwiczeniowa P-22',
        building: 'P',
        floor: 2,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-23',
        name: 'Sala ćwiczeniowa P-23',
        building: 'P',
        floor: 2,
        capacity: 20,
        type: 'Sala ćwiczeniowa',
        equipment: 'Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-32',
        name: 'Sala ćwiczeniowa P-32',
        building: 'P',
        floor: 3,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-33',
        name: 'Sala ćwiczeniowa P-33',
        building: 'P',
        floor: 3,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-34',
        name: 'Sala ćwiczeniowa P-34',
        building: 'P',
        floor: 3,
        capacity: 20,
        type: 'Sala ćwiczeniowa',
        equipment: 'Tablica',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-41',
        name: 'Sala ćwiczeniowa P-41',
        building: 'P',
        floor: 4,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica, Komputery',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-42',
        name: 'Sala ćwiczeniowa P-42',
        building: 'P',
        floor: 4,
        capacity: 30,
        type: 'Sala ćwiczeniowa',
        equipment: 'Projektor, Tablica, Komputery',
        status: 'Wolna',
        maxReservationHours: 4
      },
      {
        roomNumber: 'P-43',
        name: 'Sala ćwiczeniowa P-43',
        building: 'P',
        floor: 4,
        capacity: 20,
        type: 'Sala ćwiczeniowa',
        equipment: 'Tablica, Komputery',
        status: 'Wolna',
        maxReservationHours: 4
      }
    ];

    const fullDayClasses = [
      {
        title: 'Wprowadzenie do metod numerycznych',
        start: '09:45',
        end: '11:15'
      },
      {
        title: 'Programowanie funkcyjne',
        start: '11:30',
        end: '13:00'
      },
      {
        title: 'Programowanie i komunikacja serwerów aplikacyjnych',
        start: '13:30',
        end: '15:00'
      },
      {
        title: 'Języki i paradygmaty programowania',
        start: '15:15',
        end: '16:45'
      },
      {
        title: 'Sieci komputerowe',
        start: '17:00',
        end: '18:30'
      },
      {
        title: 'Bazy danych',
        start: '18:45',
        end: '20:15'
      }
    ];

    const fullDays = [
      '2026-02-28',
      '2026-03-28',
      '2026-05-09',
      '2026-06-06'
    ];

    const shortDays = [
      '2026-03-14',
      '2026-04-18',
      '2026-05-23'
    ];

    const shortDayClasses = fullDayClasses.filter(
      (item) => item.title !== 'Wprowadzenie do metod numerycznych'
    );

    const createDateTime = (date, time) => {
      return new Date(`${date}T${time}:00`);
    };

    const createOrUpdateUser = async ({ name, email, password, role }) => {
      const passwordHash = await bcrypt.hash(password, 10);

      const existingUser = await prisma.user.findUnique({
        where: {
          email
        }
      });

      if (existingUser) {
        return prisma.user.update({
          where: {
            id: existingUser.id
          },
          data: {
            name,
            passwordHash,
            role
          }
        });
      }

      return prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role
        }
      });
    };

    const createOrUpdateRoom = async (roomData) => {
      const existingRoom = await prisma.room.findFirst({
        where: {
          roomNumber: roomData.roomNumber
        }
      });

      if (existingRoom) {
        return prisma.room.update({
          where: {
            id: existingRoom.id
          },
          data: roomData
        });
      }

      return prisma.room.create({
        data: roomData
      });
    };

    const createReservationIfNotExists = async ({
      title,
      startTime,
      endTime,
      status,
      roomId,
      userId
    }) => {
      const existingReservation = await prisma.reservation.findFirst({
        where: {
          title,
          startTime,
          endTime,
          roomId
        }
      });

      if (existingReservation) {
        return existingReservation;
      }

      return prisma.reservation.create({
        data: {
          title,
          startTime,
          endTime,
          status,
          roomId,
          userId,
          reminderSent: false
        }
      });
    };

    const admin = await createOrUpdateUser({
      name: 'Opiekun Sal',
      email: 'admin',
      password: 'admin123',
      role: 'ADMIN'
    });

    const testUser = await createOrUpdateUser({
      name: 'Alicja Bugajska',
      email: 'alicja@test.pl',
      password: 'test123',
      role: 'USER'
    });

    const rooms = {};

    for (const roomData of roomsData) {
      const room = await createOrUpdateRoom(roomData);
      rooms[room.roomNumber] = room;
    }

    await createReservationIfNotExists({
      title: 'Test rezerwacji użytkownika',
      startTime: createDateTime('2026-05-28', '14:00'),
      endTime: createDateTime('2026-05-28', '16:00'),
      status: 'Anulowana',
      roomId: rooms['P-22'].id,
      userId: testUser.id
    });

    await createReservationIfNotExists({
      title: 'Spotkanie projektowe',
      startTime: createDateTime('2026-05-31', '16:06'),
      endTime: createDateTime('2026-05-31', '18:06'),
      status: 'Aktywna',
      roomId: rooms['P-21'].id,
      userId: testUser.id
    });

    await createReservationIfNotExists({
      title: 'Prezentacja projektu',
      startTime: createDateTime('2026-06-03', '10:00'),
      endTime: createDateTime('2026-06-03', '12:00'),
      status: 'Aktywna',
      roomId: rooms['P-23'].id,
      userId: testUser.id
    });

    for (const date of fullDays) {
      for (const classItem of fullDayClasses) {
        await createReservationIfNotExists({
          title: `Plan zajęć — ${classItem.title}`,
          startTime: createDateTime(date, classItem.start),
          endTime: createDateTime(date, classItem.end),
          status: 'Aktywna',
          roomId: rooms['P-42'].id,
          userId: admin.id
        });
      }
    }

    for (const date of shortDays) {
      for (const classItem of shortDayClasses) {
        await createReservationIfNotExists({
          title: `Plan zajęć — ${classItem.title}`,
          startTime: createDateTime(date, classItem.start),
          endTime: createDateTime(date, classItem.end),
          status: 'Aktywna',
          roomId: rooms['P-42'].id,
          userId: admin.id
        });
      }
    }

    res.json({
      message: 'Baza online została uzupełniona danymi startowymi.',
      accounts: {
        admin: {
          login: 'admin',
          password: 'admin123'
        },
        user: {
          login: 'alicja@test.pl',
          password: 'test123'
        }
      },
      roomsCount: roomsData.length,
      note: 'Endpoint seedujący jest tymczasowy. Po seedowaniu warto go usunąć.'
    });
  } catch (error) {
    console.error('Błąd seedowania online:', error);

    res.status(500).json({
      error: 'Błąd seedowania bazy online',
      details: error.message
    });
  }
});

const PORT = process.env.PORT || 3000;



app.listen(PORT, () => {
  console.log(`Server działa na http://localhost:${PORT}`);
});