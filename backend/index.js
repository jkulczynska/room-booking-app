// CRUD sal


const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({});

const express = require('express');
const cors = require('cors');

const app = express();

const PDFDocument = require('pdfkit');

app.use(cors());
app.use(express.json());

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
app.post('/api/rooms', async (req, res) => {
  try {
    const { name, roomNumber, building, floor, capacity, type, equipment, status } = req.body;

    const newRoom = await prisma.room.create({
      data: {
              name,
              roomNumber,
              building,
              floor,
              capacity,
              type,
              equipment,
              status
            }
    });

    res.json(newRoom);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Coś poszło nie tak' });
  }
});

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

app.delete('/api/rooms/:id', async (req, res) => {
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


app.put('/api/rooms/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const { name,
              roomNumber,
              building,
              floor,
              capacity,
              type,
              equipment,
              status } = req.body;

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
              status
            }
    });

    res.json(updatedRoom);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Błąd edycji sali' });
  }
});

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

    rooms.forEach((room) => {
      doc
        .fontSize(12)
        .text(
          `${room.name} | Sala: ${room.roomNumber} | Budynek: ${room.building} | Pojemnosc: ${room.capacity}`
        );

      doc.moveDown(0.5);
    });

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      error: 'Błąd generowania PDF'
    });
  }
});


const PORT = 3000;

app.listen(PORT, () => {
  console.log(`Server działa na http://localhost:${PORT}`);
});