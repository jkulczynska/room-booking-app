const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const rooms = [
  {
    name: 'Sala ćwiczeniowa P-21',
    roomNumber: 'P-21',
    building: 'P',
    floor: 2,
    capacity: 30,
    type: 'Sala ćwiczeniowa',
    equipment: 'Projektor, Komputery, Tablica interaktywna',
    status: 'Wolna'
  },

  {
    name: 'Sala ćwiczeniowa P-22',
    roomNumber: 'P-22',
    building: 'P',
    floor: 2,
    capacity: 30,
    type: 'Sala ćwiczeniowa',
    equipment: 'Projektor, Tablica, Nagłośnienie',
    status: 'Wolna'
  },

  {
    name: 'Sala ćwiczeniowa P-23',
    roomNumber: 'P-23',
    building: 'P',
    floor: 2,
    capacity: 20,
    type: 'Sala ćwiczeniowa',
    equipment: 'Komputery, Projektor',
    status: 'Wolna'
  },

  {
  name: 'Sala ćwiczeniowa P-32',
  roomNumber: 'P-32',
  building: 'P',
  floor: 3,
  capacity: 30,
  type: 'Sala ćwiczeniowa',
  equipment: 'Projektor, Tablica suchościeralna',
  status: 'Wolna'
},

{
  name: 'Sala ćwiczeniowa P-33',
  roomNumber: 'P-33',
  building: 'P',
  floor: 3,
  capacity: 30,
  type: 'Sala ćwiczeniowa',
  equipment: 'Komputery, Projektor, Klimatyzacja',
  status: 'Wolna'
},

{
  name: 'Sala ćwiczeniowa P-34',
  roomNumber: 'P-34',
  building: 'P',
  floor: 3,
  capacity: 20,
  type: 'Sala ćwiczeniowa',
  equipment: 'Projektor, Tablica',
  status: 'Wolna'
},

{
  name: 'Sala ćwiczeniowa P-41',
  roomNumber: 'P-41',
  building: 'P',
  floor: 4,
  capacity: 30,
  type: 'Sala ćwiczeniowa',
  equipment: 'Projektor, Komputery, Drukarka',
  status: 'Wolna'
},

{
  name: 'Sala ćwiczeniowa P-42',
  roomNumber: 'P-42',
  building: 'P',
  floor: 4,
  capacity: 30,
  type: 'Sala ćwiczeniowa',
  equipment: 'Projektor, Tablica interaktywna',
  status: 'Wolna'
},

{
  name: 'Sala ćwiczeniowa P-43',
  roomNumber: 'P-43',
  building: 'P',
  floor: 4,
  capacity: 20,
  type: 'Sala ćwiczeniowa',
  equipment: 'Komputery, Projektor',
  status: 'Wolna'
}
  


];

async function main() {
  console.log('Start seed...');

  await prisma.room.deleteMany();

  for (const room of rooms) {
    await prisma.room.create({
      data: room
    });
  }

  console.log('Seed done...');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });