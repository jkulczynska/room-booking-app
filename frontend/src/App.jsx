import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const emptyRoomForm = {
  name: '',
  roomNumber: '',
  building: '',
  floor: '',
  capacity: '',
  type: 'Sala ćwiczeniowa',
  equipment: '',
  status: 'Wolna',
  maxReservationHours: '4'
};

const emptyReservationForm = {
  title: '',
  date: '',
  startTime: '',
  endTime: ''
};

function App() {
  const [activeView, setActiveView] = useState('rooms');

  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [building, setBuilding] = useState('all');
  const [status, setStatus] = useState('all');
  const [selectedEquipment, setSelectedEquipment] = useState([]);

  const [availabilitySearch, setAvailabilitySearch] = useState({
    date: '',
    startTime: '',
    endTime: '',
    capacity: ''
  });

  const [availableRooms, setAvailableRooms] = useState([]);
  const [availabilityMode, setAvailabilityMode] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  const [showRoomForm, setShowRoomForm] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [newRoom, setNewRoom] = useState(emptyRoomForm);
  const [roomFormMessage, setRoomFormMessage] = useState('');
  const [roomFormError, setRoomFormError] = useState('');
  const [pageMessage, setPageMessage] = useState('');
  const [pageError, setPageError] = useState('');

  const [showReservationForm, setShowReservationForm] = useState(false);
  const [selectedReservationRoom, setSelectedReservationRoom] = useState(null);
  const [reservationForm, setReservationForm] = useState(emptyReservationForm);
  const [reservationFormError, setReservationFormError] = useState('');
  const [reservationSaving, setReservationSaving] = useState(false);

  const [reservations, setReservations] = useState([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);
  const [reservationsError, setReservationsError] = useState('');
  const [reservationsMessage, setReservationsMessage] = useState('');

  const [roomUsageReport, setRoomUsageReport] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  const [calendarBuilding, setCalendarBuilding] = useState('all');
  const [calendarRoomType, setCalendarRoomType] = useState('all');
  const [calendarEquipment, setCalendarEquipment] = useState([]);
  const [calendarRoomId, setCalendarRoomId] = useState('all');

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    return `${today.getFullYear()}-${month}`;
  });

  const [calendarReservations, setCalendarReservations] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState('');

  const [authMode, setAuthMode] = useState('login');
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user')) || null
  );

  const [loginForm, setLoginForm] = useState({
    email: '',
    password: ''
  });

  const [registerForm, setRegisterForm] = useState({
    name: '',
    email: '',
    password: '',
    repeatPassword: ''
  });

  const [authMessage, setAuthMessage] = useState('');

  const equipmentOptions = [
    'Projektor',
    'Komputery',
    'Tablica',
    'Klimatyzacja',
    'Drukarka',
    'Nagłośnienie'
  ];

  useEffect(() => {
    if (!token) {
      return;
    }

    let isActive = true;

    const loadRooms = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/rooms');

        if (!response.ok) {
          throw new Error('Nie udało się pobrać sal.');
        }

        const data = await response.json();

        if (isActive) {
          setRooms(data);
        }
      } catch (error) {
        console.error('Błąd pobierania sal:', error);
      }
    };

    loadRooms();

    return () => {
      isActive = false;
    };
  }, [token]);

  const refreshRooms = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/rooms');

      if (!response.ok) {
        throw new Error('Nie udało się pobrać sal.');
      }

      const data = await response.json();
      setRooms(data);
    } catch (error) {
      console.error('Błąd pobierania sal:', error);
    }
  };

  const loadMyReservations = async () => {
    setReservationsLoading(true);
    setReservationsError('');

    try {
      const response = await fetch(
        'http://localhost:3000/api/my-reservations',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setReservationsError(
          data.error || 'Nie udało się pobrać Twoich rezerwacji.'
        );
        return;
      }

      setReservations(data);
    } catch (error) {
      console.error(error);
      setReservationsError('Nie udało się połączyć z backendem.');
    } finally {
      setReservationsLoading(false);
    }
  };

  const loadRoomUsageReport = async () => {
  setReportLoading(true);
  setReportError('');

  try {
    const response = await fetch(
      'http://localhost:3000/api/reports/rooms-usage',
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

if (!response.ok) {
  setRoomUsageReport([]);
  setReportError(data.error || 'Nie udało się pobrać raportu.');
  return;
}

    setRoomUsageReport(data);
  } catch (error) {
    console.error(error);
    setReportError('Nie udało się połączyć z backendem.');
  } finally {
    setReportLoading(false);
  }
};

const exportRoomUsageReportToCsv = () => {
  if (roomUsageReport.length === 0) {
    setReportError('Brak danych do eksportu.');
    return;
  }

  const headers = [
    'Sala',
    'Nazwa',
    'Budynek',
    'Pojemnosc',
    'Wszystkie rezerwacje',
    'Nadchodzace rezerwacje',
    'Zakonczone rezerwacje',
    'Anulowane rezerwacje'
  ];

  const rows = roomUsageReport.map((room) => [
    room.roomNumber,
    room.roomName,
    room.building,
    room.capacity,
    room.totalReservations,
    room.upcomingReservations,
    room.finishedReservations,
    room.cancelledReservations
  ]);

  const csvContent = [headers, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(';')
    )
    .join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'raport-wykorzystania-sal.csv';
  link.click();

  URL.revokeObjectURL(url);
};

const exportRoomUsageReportToPdf = () => {
  if (roomUsageReport.length === 0) {
    setReportError('Brak danych do eksportu.');
    return;
  }

  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text('Raport wykorzystania sal', 14, 18);

  doc.setFontSize(10);
  doc.text(`Data wygenerowania: ${new Date().toLocaleString('pl-PL')}`, 14, 26);

  const totalRooms = roomUsageReport.length;
  const totalReservations = roomUsageReport.reduce(
    (sum, room) => sum + room.totalReservations,
    0
  );
  const upcomingReservations = roomUsageReport.reduce(
    (sum, room) => sum + room.upcomingReservations,
    0
  );
  const finishedReservations = roomUsageReport.reduce(
    (sum, room) => sum + room.finishedReservations,
    0
  );
  const cancelledReservations = roomUsageReport.reduce(
    (sum, room) => sum + room.cancelledReservations,
    0
  );

  doc.text(`Liczba sal: ${totalRooms}`, 14, 36);
  doc.text(`Wszystkie rezerwacje: ${totalReservations}`, 14, 43);
  doc.text(`Nadchodzace rezerwacje: ${upcomingReservations}`, 14, 50);
  doc.text(`Zakonczone rezerwacje: ${finishedReservations}`, 14, 57);
  doc.text(`Anulowane rezerwacje: ${cancelledReservations}`, 14, 64);

  autoTable(doc, {
    startY: 74,
    head: [
      [
        'Sala',
        'Nazwa',
        'Budynek',
        'Pojemnosc',
        'Wszystkie',
        'Nadchodzace',
        'Zakonczone',
        'Anulowane'
      ]
    ],
    body: roomUsageReport.map((room) => [
      room.roomNumber,
      room.roomName,
      room.building,
      room.capacity,
      room.totalReservations,
      room.upcomingReservations,
      room.finishedReservations,
      room.cancelledReservations
    ]),
    styles: {
      fontSize: 8
    },
    headStyles: {
      fillColor: [37, 99, 235]
    }
  });

  doc.save('raport-wykorzystania-sal.pdf');
};

  const loadCalendarReservations = async () => {
    setCalendarLoading(true);
    setCalendarError('');

    try {
      const response = await fetch('http://localhost:3000/api/reservations');

      const data = await response.json();

      if (!response.ok) {
        setCalendarError(data.error || 'Nie udało się pobrać rezerwacji.');
        return;
      }

      const activeReservations = data.filter(
        (reservation) => reservation.status !== 'Anulowana'
      );

      setCalendarReservations(activeReservations);
    } catch (error) {
      console.error(error);
      setCalendarError('Nie udało się połączyć z backendem.');
    } finally {
      setCalendarLoading(false);
    }
  };

  const closeRoomForm = () => {
    setShowRoomForm(false);
    setEditingRoomId(null);
    setNewRoom(emptyRoomForm);
    setRoomFormMessage('');
    setRoomFormError('');
  };

  const closeReservationForm = () => {
    setShowReservationForm(false);
    setSelectedReservationRoom(null);
    setReservationForm(emptyReservationForm);
    setReservationFormError('');
    setReservationSaving(false);
  };

  const openRoomsView = () => {
    setActiveView('rooms');
    setReservationsMessage('');
    setReservationsError('');
    setCalendarError('');
  };

  const openReservationsView = async () => {
    closeRoomForm();
    closeReservationForm();
    setPageMessage('');
    setPageError('');
    setReservationsMessage('');
    setReservationsError('');
    setCalendarError('');
    setActiveView('reservations');
    await loadMyReservations();
  };

  const openScheduleView = async () => {
    closeRoomForm();
    closeReservationForm();
    setPageMessage('');
    setPageError('');
    setReservationsMessage('');
    setReservationsError('');
    setCalendarError('');
    setActiveView('schedule');
    await loadCalendarReservations();
  };

const openReportsView = async () => {
  if (user.role !== 'ADMIN') {
    setReportError('Brak uprawnień administratora');
    setRoomUsageReport([]);
    return;
  }

  closeRoomForm();
  closeReservationForm();
  setPageMessage('');
  setPageError('');
  setReservationsMessage('');
  setReservationsError('');
  setCalendarError('');
  setReportError('');
  setActiveView('reports');
  await loadRoomUsageReport();
};

  const openCreateRoomForm = () => {
    closeReservationForm();
    setEditingRoomId(null);
    setNewRoom(emptyRoomForm);
    setRoomFormMessage('');
    setRoomFormError('');
    setPageMessage('');
    setPageError('');
    setShowRoomForm(true);
  };

  const openEditRoomForm = (room) => {
    closeReservationForm();
    setEditingRoomId(room.id);
    setNewRoom({
      name: room.name,
      roomNumber: room.roomNumber,
      building: room.building,
      floor: String(room.floor),
      capacity: String(room.capacity),
      type: room.type,
      equipment: room.equipment,
      status: room.status,
      maxReservationHours: String(room.maxReservationHours || 4)
    });

    setRoomFormMessage('');
    setRoomFormError('');
    setPageMessage('');
    setPageError('');
    setShowRoomForm(true);

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const openReservationForm = (room) => {
    closeRoomForm();
    setSelectedReservationRoom(room);
    setReservationForm(emptyReservationForm);
    setReservationFormError('');
    setPageMessage('');
    setPageError('');
    setShowReservationForm(true);

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthMessage('');

    if (!loginForm.email || !loginForm.password) {
      setAuthMessage('Wypełnij login i hasło.');
      return;
    }

    try {
      const response = await fetch('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(loginForm)
      });

      const data = await response.json();

      if (!response.ok) {
        setAuthMessage(data.error || 'Błąd logowania.');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);
      setActiveView('rooms');
      setAuthMessage('');
    } catch (error) {
      console.error(error);
      setAuthMessage('Nie udało się połączyć z backendem.');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthMessage('');

    if (
      !registerForm.name ||
      !registerForm.email ||
      !registerForm.password ||
      !registerForm.repeatPassword
    ) {
      setAuthMessage('Wypełnij wszystkie pola.');
      return;
    }

    if (registerForm.password.length < 6) {
      setAuthMessage('Hasło musi mieć minimum 6 znaków.');
      return;
    }

    if (registerForm.password !== registerForm.repeatPassword) {
      setAuthMessage('Hasła nie są takie same.');
      return;
    }

    try {
      const response = await fetch('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: registerForm.name,
          email: registerForm.email,
          password: registerForm.password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setAuthMessage(data.error || 'Błąd rejestracji.');
        return;
      }

      setAuthMessage('Konto zostało utworzone. Możesz się zalogować.');
      setAuthMode('login');

      setLoginForm({
        email: registerForm.email,
        password: ''
      });

      setRegisterForm({
        name: '',
        email: '',
        password: '',
        repeatPassword: ''
      });
    } catch (error) {
      console.error(error);
      setAuthMessage('Nie udało się połączyć z backendem.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setToken(null);
    setUser(null);
    setActiveView('rooms');
    setRooms([]);
    setReservations([]);
    setCalendarReservations([]);
    setRoomUsageReport([]);
    setSearch('');
    setBuilding('all');
    setStatus('all');
    setSelectedEquipment([]);

    setAvailabilitySearch({
      date: '',
      startTime: '',
      endTime: '',
      capacity: ''
    });
    setAvailableRooms([]);
    setAvailabilityMode(false);
    setAvailabilityError('');

    setCalendarBuilding('all');
    setCalendarRoomType('all');
    setCalendarEquipment([]);
    setCalendarRoomId('all');

    closeRoomForm();
    closeReservationForm();
    setPageMessage('');
    setPageError('');
    setReservationsMessage('');
    setReservationsError('');
    setCalendarError('');
    setReportError('');
    setLoginForm({
      email: '',
      password: ''
    });
  };

  const handleEquipmentChange = (equipment) => {
    if (selectedEquipment.includes(equipment)) {
      setSelectedEquipment(
        selectedEquipment.filter((item) => item !== equipment)
      );
    } else {
      setSelectedEquipment([...selectedEquipment, equipment]);
    }
  };

  const handleAvailabilitySearch = async () => {
    setAvailabilityError('');

    if (
      !availabilitySearch.date ||
      !availabilitySearch.startTime ||
      !availabilitySearch.endTime
    ) {
      setAvailabilityError('Podaj datę oraz godzinę rozpoczęcia i zakończenia.');
      return;
    }

    const start = new Date(
      `${availabilitySearch.date}T${availabilitySearch.startTime}:00`
    );
    const end = new Date(
      `${availabilitySearch.date}T${availabilitySearch.endTime}:00`
    );

    if (start >= end) {
      setAvailabilityError(
        'Godzina zakończenia musi być późniejsza niż rozpoczęcia.'
      );
      return;
    }

    setAvailabilityLoading(true);

    try {
      const params = new URLSearchParams({
        date: availabilitySearch.date,
        startTime: availabilitySearch.startTime,
        endTime: availabilitySearch.endTime
      });

      if (building !== 'all') {
        params.append('building', building);
      }

      if (availabilitySearch.capacity) {
        params.append('capacity', availabilitySearch.capacity);
      }

      if (selectedEquipment.length > 0) {
        params.append('equipment', selectedEquipment.join(','));
      }

      const response = await fetch(
        `http://localhost:3000/api/rooms/available/search?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        setAvailabilityError(
          data.error || 'Nie udało się wyszukać dostępnych sal.'
        );
        return;
      }

      setAvailableRooms(data);
      setAvailabilityMode(true);
    } catch (error) {
      console.error(error);
      setAvailabilityError('Nie udało się połączyć z backendem.');
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const clearAvailabilitySearch = () => {
    setAvailabilitySearch({
      date: '',
      startTime: '',
      endTime: '',
      capacity: ''
    });

    setAvailableRooms([]);
    setAvailabilityMode(false);
    setAvailabilityError('');
  };

  const handleCalendarEquipmentChange = (equipment) => {
    if (calendarEquipment.includes(equipment)) {
      setCalendarEquipment(
        calendarEquipment.filter((item) => item !== equipment)
      );
    } else {
      setCalendarEquipment([...calendarEquipment, equipment]);
    }
  };

  const getFilteredCalendarReservations = () => {
    return calendarReservations.filter((reservation) => {
      const room = reservation.room;

      if (!room) {
        return false;
      }

      const matchesBuilding =
        calendarBuilding === 'all' || room.building === calendarBuilding;

      const matchesType =
        calendarRoomType === 'all' || room.type === calendarRoomType;

      const matchesRoom =
        calendarRoomId === 'all' || String(room.id) === String(calendarRoomId);

      const matchesEquipment =
        calendarEquipment.length === 0 ||
        calendarEquipment.every((equipment) =>
          room.equipment.toLowerCase().includes(equipment.toLowerCase())
        );

      return matchesBuilding && matchesType && matchesRoom && matchesEquipment;
    });
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();

    setRoomFormMessage('');
    setRoomFormError('');
    setPageMessage('');
    setPageError('');

    if (
      !newRoom.name ||
      !newRoom.roomNumber ||
      !newRoom.building ||
      newRoom.floor === '' ||
      !newRoom.capacity ||
      !newRoom.type ||
      !newRoom.equipment ||
      !newRoom.status
    ) {
      setRoomFormError('Uzupełnij wszystkie pola formularza.');
      return;
    }

    if (Number(newRoom.floor) < 0 || Number(newRoom.capacity) <= 0) {
      setRoomFormError('Piętro i pojemność muszą mieć poprawne wartości.');
      return;
    }

    const roomData = {
      name: newRoom.name,
      roomNumber: newRoom.roomNumber,
      building: newRoom.building,
      floor: Number(newRoom.floor),
      capacity: Number(newRoom.capacity),
      type: newRoom.type,
      equipment: newRoom.equipment,
      status: newRoom.status,
      maxReservationHours: Number(newRoom.maxReservationHours)
    };

    const isEditing = editingRoomId !== null;
    const url = isEditing
      ? `http://localhost:3000/api/rooms/${editingRoomId}`
      : 'http://localhost:3000/api/rooms';

    const method = isEditing ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(roomData)
      });

      const data = await response.json();

      if (!response.ok) {
        setRoomFormError(
          data.error ||
            (isEditing
              ? 'Nie udało się edytować sali.'
              : 'Nie udało się dodać sali.')
        );
        return;
      }

      setRoomFormMessage(
        isEditing
          ? `Sala ${data.roomNumber} została zaktualizowana.`
          : `Sala ${data.roomNumber} została dodana.`
      );

      setNewRoom(emptyRoomForm);
      setEditingRoomId(null);

      await refreshRooms();
    } catch (error) {
      console.error(error);
      setRoomFormError('Nie udało się połączyć z backendem.');
    }
  };

  const handleDeleteRoom = async (room) => {
    const confirmation = window.confirm(
      `Czy na pewno chcesz usunąć salę ${room.roomNumber}?`
    );

    if (!confirmation) {
      return;
    }

    setPageMessage('');
    setPageError('');
    closeRoomForm();
    closeReservationForm();

    try {
      const response = await fetch(
        `http://localhost:3000/api/rooms/${room.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setPageError(data.error || 'Nie udało się usunąć sali.');
        return;
      }

      setPageMessage(`Sala ${room.roomNumber} została usunięta.`);
      await refreshRooms();
    } catch (error) {
      console.error(error);
      setPageError('Nie udało się połączyć z backendem.');
    }
  };

  const handleCreateReservation = async (e) => {
    e.preventDefault();

    if (reservationSaving) {
      return;
    }

    setReservationFormError('');
    setReservationsMessage('');
    setReservationsError('');

    if (!selectedReservationRoom) {
      setReservationFormError('Nie wybrano sali do rezerwacji.');
      return;
    }

    if (
      !reservationForm.title ||
      !reservationForm.date ||
      !reservationForm.startTime ||
      !reservationForm.endTime
    ) {
      setReservationFormError('Uzupełnij wszystkie dane rezerwacji.');
      return;
    }

    const startTime = new Date(
      `${reservationForm.date}T${reservationForm.startTime}:00`
    );
    const endTime = new Date(
      `${reservationForm.date}T${reservationForm.endTime}:00`
    );

    if (startTime >= endTime) {
      setReservationFormError(
        'Godzina zakończenia musi być późniejsza niż rozpoczęcia.'
      );
      return;
    }

    if (startTime <= new Date()) {
      setReservationFormError('Nie można utworzyć rezerwacji w przeszłości.');
      return;
    }

    setReservationSaving(true);

    try {
      const response = await fetch(`${API_URL}/api/reservations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          title: reservationForm.title,
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          status: 'Aktywna',
          roomId: selectedReservationRoom.id
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setReservationFormError(
          data.error || 'Nie udało się utworzyć rezerwacji.'
        );
        return;
      }

      closeReservationForm();
      setReservationsMessage(
        `Rezerwacja sali ${data.room.roomNumber} została utworzona.`
      );
      setActiveView('reservations');
      await loadMyReservations();
      await refreshRooms();

      if (activeView === 'schedule') {
        await loadCalendarReservations();
      }
    } catch (error) {
      console.error(error);
      setReservationFormError('Nie udało się połączyć z backendem.');
    } finally {
      setReservationSaving(false);
    }
  };

  const handleCancelReservation = async (reservation) => {
    const confirmation = window.confirm(
      `Czy na pewno chcesz anulować rezerwację sali ${reservation.room.roomNumber}?`
    );

    if (!confirmation) {
      return;
    }

    setReservationsMessage('');
    setReservationsError('');

    try {
      const response = await fetch(
        `http://localhost:3000/api/my-reservations/${reservation.id}/cancel`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setReservationsError(
          data.error || 'Nie udało się anulować rezerwacji.'
        );
        return;
      }

      setReservationsMessage('Rezerwacja została anulowana.');
      await loadMyReservations();
    } catch (error) {
      console.error(error);
      setReservationsError('Nie udało się połączyć z backendem.');
    }
  };

  const formatDate = (dateValue) => {
    return new Date(dateValue).toLocaleDateString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatTime = (dateValue) => {
    return new Date(dateValue).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const canCancelReservation = (reservation) => {
    return (
      reservation.status !== 'Anulowana' &&
      new Date(reservation.startTime) > new Date()
    );
  };

  const getTodayDate = () => {
    const date = new Date();
    const timezoneOffset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - timezoneOffset)
      .toISOString()
      .split('T')[0];
  };

  const getReservationDisplayStatus = (reservation) => {
  if (reservation.status === 'Anulowana') {
    return 'Anulowana';
  }

  if (new Date(reservation.endTime) <= new Date()) {
    return 'Zrealizowana';
  }

  return 'Aktywna';
};

const getReservationBadgeClass = (reservation) => {
  const displayStatus = getReservationDisplayStatus(reservation);

  if (displayStatus === 'Anulowana') {
    return 'reservationBadge cancelled';
  }

  if (displayStatus === 'Zrealizowana') {
    return 'reservationBadge finished';
  }

  return 'reservationBadge active';
};

  const getMonthDays = () => {
    const [year, month] = calendarMonth.split('-').map(Number);

    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    const days = [];
    const firstWeekday = firstDay.getDay() === 0 ? 7 : firstDay.getDay();

    for (let i = 1; i < firstWeekday; i++) {
      days.push(null);
    }

    for (let day = 1; day <= lastDay.getDate(); day++) {
      days.push(new Date(year, month - 1, day));
    }

    return days;
  };

  const formatCalendarDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  const getReservationsForDay = (date) => {
    const dateKey = formatCalendarDateKey(date);
    const filteredCalendarReservations = getFilteredCalendarReservations();

    return filteredCalendarReservations.filter((reservation) => {
      const reservationDate = formatCalendarDateKey(
        new Date(reservation.startTime)
      );

      return reservationDate === dateKey;
    });
  };

  const goToPreviousMonth = () => {
    const [year, month] = calendarMonth.split('-').map(Number);
    const previousMonth = new Date(year, month - 2, 1);
    const nextValue = `${previousMonth.getFullYear()}-${String(
      previousMonth.getMonth() + 1
    ).padStart(2, '0')}`;

    setCalendarMonth(nextValue);
  };

  const goToNextMonth = () => {
    const [year, month] = calendarMonth.split('-').map(Number);
    const nextMonth = new Date(year, month, 1);
    const nextValue = `${nextMonth.getFullYear()}-${String(
      nextMonth.getMonth() + 1
    ).padStart(2, '0')}`;

    setCalendarMonth(nextValue);
  };

  const monthDays = getMonthDays();

  const baseRooms = availabilityMode ? availableRooms : rooms;

  const displayedRooms = baseRooms.filter((room) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      room.name.toLowerCase().includes(searchText) ||
      room.roomNumber.toLowerCase().includes(searchText) ||
      room.type.toLowerCase().includes(searchText);

    const matchesBuilding =
      building === 'all' || room.building === building;

    const matchesStatus =
      status === 'all' || room.status === status;

    const matchesEquipment =
      selectedEquipment.length === 0 ||
      selectedEquipment.every((equipment) =>
        room.equipment.toLowerCase().includes(equipment.toLowerCase())
      );

    return matchesSearch && matchesBuilding && matchesStatus && matchesEquipment;
  });

  if (!token || !user) {
    return (
      <div className="authPage">
        <div className="authCard">
          <div className="authLogo">▣</div>

          <h1>System rezerwacji sal</h1>
          <p className="authSubtitle">
            Zaloguj się lub utwórz konto, aby korzystać z aplikacji.
          </p>

          <div className="authTabs">
            <button
              type="button"
              className={authMode === 'login' ? 'active' : ''}
              onClick={() => {
                setAuthMode('login');
                setAuthMessage('');
              }}
            >
              Logowanie
            </button>

            <button
              type="button"
              className={authMode === 'register' ? 'active' : ''}
              onClick={() => {
                setAuthMode('register');
                setAuthMessage('');
              }}
            >
              Rejestracja
            </button>
          </div>

          {authMessage && <div className="authMessage">{authMessage}</div>}

          {authMode === 'login' ? (
            <form onSubmit={handleLogin}>
              <label>Login lub e-mail</label>
              <input
                type="text"
                placeholder="np. admin albo student@uczelnia.pl"
                value={loginForm.email}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, email: e.target.value })
                }
              />

              <label>Hasło</label>
              <input
                type="password"
                placeholder="Wpisz hasło"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm({ ...loginForm, password: e.target.value })
                }
              />

              <button type="submit" className="primaryBtn">
                Zaloguj się
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister}>
              <label>Imię i nazwisko</label>
              <input
                type="text"
                placeholder="np. Jan Kowalski"
                value={registerForm.name}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, name: e.target.value })
                }
              />

              <label>E-mail</label>
              <input
                type="email"
                placeholder="np. student@uczelnia.pl"
                value={registerForm.email}
                onChange={(e) =>
                  setRegisterForm({ ...registerForm, email: e.target.value })
                }
              />

              <label>Hasło</label>
              <input
                type="password"
                placeholder="Minimum 6 znaków"
                value={registerForm.password}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    password: e.target.value
                  })
                }
              />

              <label>Powtórz hasło</label>
              <input
                type="password"
                placeholder="Powtórz hasło"
                value={registerForm.repeatPassword}
                onChange={(e) =>
                  setRegisterForm({
                    ...registerForm,
                    repeatPassword: e.target.value
                  })
                }
              />

              <button type="submit" className="primaryBtn">
                Utwórz konto
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logoBox">
          <div className="logoIcon">▣</div>
          <div>
            <h2>System</h2>
            <p>Rezerwacji Sal</p>
          </div>
        </div>

        <nav>
          <a
            className={activeView === 'rooms' ? 'active' : ''}
            onClick={openRoomsView}
          >
            Sale
          </a>

          <a
            className={activeView === 'reservations' ? 'active' : ''}
            onClick={openReservationsView}
          >
            Rezerwacje
          </a>

          <a
            className={activeView === 'schedule' ? 'active' : ''}
            onClick={openScheduleView}
          >
            Kalendarz
          </a>

{user.role === 'ADMIN' && (
  <a
    className={activeView === 'reports' ? 'active' : ''}
    onClick={openReportsView}
  >
    Raporty
  </a>
)}
        </nav>

        <div className="userBox">
          <p>Zalogowano jako:</p>
          <strong>{user.name}</strong>
          <span>{user.role}</span>
          <button type="button" onClick={handleLogout}>
            Wyloguj
          </button>
        </div>
      </aside>

      <main className="main">
        {activeView === 'rooms' && (
          <>
            <header className="topbar">
              <div>
                <h1>Sale</h1>
                <p>Lista sal dostępnych w systemie rezerwacji</p>
              </div>

              {user.role === 'ADMIN' && (
                <button type="button" onClick={openCreateRoomForm}>
                  + Dodaj salę
                </button>
              )}
            </header>

            {pageMessage && (
              <div className="pageMessage successMessage">{pageMessage}</div>
            )}

            {pageError && (
              <div className="pageMessage errorMessage">{pageError}</div>
            )}

            {showReservationForm && selectedReservationRoom && (
              <form className="roomFormCard" onSubmit={handleCreateReservation}>
                <div className="roomFormHeader">
                  <div>
                    <h2>Zarezerwuj salę {selectedReservationRoom.roomNumber}</h2>
                    <p>
                      {selectedReservationRoom.name} • Budynek{' '}
                      {selectedReservationRoom.building}, piętro{' '}
                      {selectedReservationRoom.floor}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="closeFormBtn"
                    onClick={closeReservationForm}
                  >
                    ×
                  </button>
                </div>

                {reservationFormError && (
                  <div className="roomFormMessage errorMessage">
                    {reservationFormError}
                  </div>
                )}

                <div className="reservationFormGrid">
                  <div className="formField">
                    <label>Cel rezerwacji</label>
                    <input
                      type="text"
                      placeholder="np. Spotkanie projektowe"
                      value={reservationForm.title}
                      onChange={(e) =>
                        setReservationForm({
                          ...reservationForm,
                          title: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="formField">
                    <label>Data</label>
                    <input
                      type="date"
                      min={getTodayDate()}
                      value={reservationForm.date}
                      onChange={(e) =>
                        setReservationForm({
                          ...reservationForm,
                          date: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="formField">
                    <label>Od godziny</label>
                    <input
                      type="time"
                      value={reservationForm.startTime}
                      onChange={(e) =>
                        setReservationForm({
                          ...reservationForm,
                          startTime: e.target.value
                        })
                      }
                    />
                  </div>

                  <div className="formField">
                    <label>Do godziny</label>
                    <input
                      type="time"
                      value={reservationForm.endTime}
                      onChange={(e) =>
                        setReservationForm({
                          ...reservationForm,
                          endTime: e.target.value
                        })
                      }
                    />
                  </div>
                </div>

                <div className="roomFormActions">
                  <button
                    type="button"
                    className="cancelBtn"
                    onClick={closeReservationForm}
                  >
                    Anuluj
                  </button>

                  <button
                    type="submit"
                    className="saveRoomBtn"
                    disabled={reservationSaving}
                  >
                    {reservationSaving ? 'Zapisywanie...' : 'Potwierdź rezerwację'}
                  </button>
                </div>
              </form>
            )}

            {showRoomForm && (
              <form className="roomFormCard" onSubmit={handleSaveRoom}>
                <div className="roomFormHeader">
                  <div>
                    <h2>
                      {editingRoomId !== null
                        ? 'Edytuj salę'
                        : 'Dodaj nową salę'}
                    </h2>
                    <p>
                      {editingRoomId !== null
                        ? 'Zmień wybrane dane sali i zapisz aktualizację.'
                        : 'Uzupełnij dane sali, która ma pojawić się w systemie.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="closeFormBtn"
                    onClick={closeRoomForm}
                  >
                    ×
                  </button>
                </div>

                {roomFormMessage && (
                  <div className="roomFormMessage successMessage">
                    {roomFormMessage}
                  </div>
                )}

                {roomFormError && (
                  <div className="roomFormMessage errorMessage">
                    {roomFormError}
                  </div>
                )}

                <div className="roomFormGrid">
                  <input
                    type="text"
                    placeholder="Nazwa sali, np. Sala ćwiczeniowa P-50"
                    value={newRoom.name}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, name: e.target.value })
                    }
                  />

                  <input
                    type="text"
                    placeholder="Numer sali, np. P-50"
                    value={newRoom.roomNumber}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, roomNumber: e.target.value })
                    }
                  />

                  <input
                    type="text"
                    placeholder="Budynek, np. P"
                    value={newRoom.building}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, building: e.target.value })
                    }
                  />

                  <input
                    type="number"
                    placeholder="Piętro"
                    value={newRoom.floor}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, floor: e.target.value })
                    }
                  />

                  <input
                    type="number"
                    placeholder="Pojemność"
                    value={newRoom.capacity}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, capacity: e.target.value })
                    }
                  />

                  <input
                    type="text"
                    placeholder="Typ sali, np. Sala ćwiczeniowa"
                    value={newRoom.type}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, type: e.target.value })
                    }
                  />

                  <input
                    type="text"
                    placeholder="Wyposażenie, np. Projektor, Tablica"
                    value={newRoom.equipment}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, equipment: e.target.value })
                    }
                  />

                  <select
                    value={newRoom.status}
                    onChange={(e) =>
                      setNewRoom({ ...newRoom, status: e.target.value })
                    }
                  >
                    <option value="Wolna">Wolna</option>
                    <option value="Zajęta">Zajęta</option>
                    <option value="W konserwacji">W konserwacji</option>
                  </select>

                  <input
                    type="number"
                    min="1"
                    max="12"
                    placeholder="Maks. czas rezerwacji (godz.)"
                    value={newRoom.maxReservationHours}
                    onChange={(e) =>
                      setNewRoom({
                        ...newRoom,
                        maxReservationHours: e.target.value
                      })
                    }
                  />
                </div>

                <div className="roomFormActions">
                  <button
                    type="button"
                    className="cancelBtn"
                    onClick={closeRoomForm}
                  >
                    Anuluj
                  </button>

                  <button type="submit" className="saveRoomBtn">
                    {editingRoomId !== null ? 'Zapisz zmiany' : 'Zapisz salę'}
                  </button>
                </div>
              </form>
            )}

            <section className="filters">
              <input
                placeholder="Szukaj po nazwie lub numerze sali..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <select
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
              >
                <option value="all">Budynek: wszystkie</option>
                <option value="P">Budynek P</option>
              </select>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">Status: wszystkie</option>
                <option value="Wolna">Wolna</option>
                <option value="Zajęta">Zajęta</option>
                <option value="W konserwacji">W konserwacji</option>
              </select>
            </section>

            <section className="equipmentFilter">
              <h3>Wyposażenie</h3>

              <div className="equipmentOptions">
                {equipmentOptions.map((equipment) => (
                  <label className="checkboxItem" key={equipment}>
                    <input
                      type="checkbox"
                      checked={selectedEquipment.includes(equipment)}
                      onChange={() => handleEquipmentChange(equipment)}
                    />
                    <span>{equipment}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="roomFormCard">
              <div className="roomFormHeader">
                <div>
                  <h2>Wyszukaj dostępne sale</h2>
                  <p>
                    Podaj termin, a system pokaże tylko sale wolne w wybranym
                    czasie.
                  </p>
                </div>
              </div>

              {availabilityError && (
                <div className="roomFormMessage errorMessage">
                  {availabilityError}
                </div>
              )}

              {availabilityMode && (
                <div className="roomFormMessage successMessage">
                  Pokazujesz sale dostępne w terminie{' '}
                  {availabilitySearch.date}, {availabilitySearch.startTime}–
                  {availabilitySearch.endTime}.
                </div>
              )}

              <div className="reservationFormGrid">
                <div className="formField">
                  <label>Data</label>
                  <input
                    type="date"
                    value={availabilitySearch.date}
                    onChange={(e) =>
                      setAvailabilitySearch({
                        ...availabilitySearch,
                        date: e.target.value
                      })
                    }
                  />
                </div>

                <div className="formField">
                  <label>Od godziny</label>
                  <input
                    type="time"
                    value={availabilitySearch.startTime}
                    onChange={(e) =>
                      setAvailabilitySearch({
                        ...availabilitySearch,
                        startTime: e.target.value
                      })
                    }
                  />
                </div>

                <div className="formField">
                  <label>Do godziny</label>
                  <input
                    type="time"
                    value={availabilitySearch.endTime}
                    onChange={(e) =>
                      setAvailabilitySearch({
                        ...availabilitySearch,
                        endTime: e.target.value
                      })
                    }
                  />
                </div>

                <div className="formField">
                  <label>Minimalna pojemność</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="np. 20"
                    value={availabilitySearch.capacity}
                    onChange={(e) =>
                      setAvailabilitySearch({
                        ...availabilitySearch,
                        capacity: e.target.value
                      })
                    }
                  />
                </div>
              </div>

              <div className="roomFormActions">
                <button
                  type="button"
                  className="saveRoomBtn"
                  onClick={handleAvailabilitySearch}
                  disabled={availabilityLoading}
                >
                  {availabilityLoading
                    ? 'Wyszukiwanie...'
                    : 'Szukaj dostępnych sal'}
                </button>

                <button
                  type="button"
                  className="cancelBtn"
                  onClick={clearAvailabilitySearch}
                >
                  Wyczyść wyszukiwanie
                </button>
              </div>
            </section>

            {availabilityMode && (
              <div className="pageMessage successMessage">
                Znaleziono dostępnych sal: {displayedRooms.length}
              </div>
            )}

            <section className="roomsGrid">
              {displayedRooms.length === 0 ? (
                <div className="emptyState">
                  {availabilityMode
                    ? 'Brak dostępnych sal spełniających wybrane kryteria.'
                    : 'Nie znaleziono sal spełniających kryteria.'}
                </div>
              ) : (
                displayedRooms.map((room) => (
                  <div className="roomCard" key={room.id}>
                    <div className="roomImage">
                      <span>{room.roomNumber}</span>
                    </div>

                    <div className="roomContent">
                      <div className="roomHeader">
                        <h3>{room.name}</h3>
                        <span className="status">{room.status}</span>
                      </div>

                      <p>
                        Budynek {room.building}, piętro {room.floor}
                      </p>
                      <p>{room.capacity} miejsc</p>
                      <p>{room.type}</p>
                      <p className="equipment">{room.equipment}</p>

                      <div className="roomAdminActions">
                        <button
                          type="button"
                          className="reserveRoomBtn"
                          onClick={() => openReservationForm(room)}
                        >
                          Zarezerwuj
                        </button>

                        {user.role === 'ADMIN' && (
                          <>
                            <button
                              type="button"
                              className="editRoomBtn"
                              onClick={() => openEditRoomForm(room)}
                            >
                              Edytuj
                            </button>

                            <button
                              type="button"
                              className="deleteRoomBtn"
                              onClick={() => handleDeleteRoom(room)}
                            >
                              Usuń
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}

        {activeView === 'reservations' && (
          <>
            <header className="topbar">
              <div>
                <h1>Moje rezerwacje</h1>
                <p>Lista sal zarezerwowanych na Twoim koncie.</p>
              </div>

              <button type="button" onClick={openRoomsView}>
                + Nowa rezerwacja
              </button>
            </header>

            {reservationsMessage && (
              <div className="pageMessage successMessage">
                {reservationsMessage}
              </div>
            )}

            {reservationsError && (
              <div className="pageMessage errorMessage">
                {reservationsError}
              </div>
            )}

            {reservationsLoading ? (
              <div className="emptyState">Pobieranie rezerwacji...</div>
            ) : reservations.length === 0 ? (
              <div className="emptyState">
                Nie masz jeszcze żadnych rezerwacji.
              </div>
            ) : (
              <section className="reservationsList">
                {reservations.map((reservation) => (
                  <article className="reservationCard" key={reservation.id}>
                    <div className="reservationMain">
                      <div className="reservationIcon">▣</div>

                      <div>
                        <h3>{reservation.room.name}</h3>
                        <p>
                          Sala {reservation.room.roomNumber} • Budynek{' '}
                          {reservation.room.building}, piętro{' '}
                          {reservation.room.floor}
                        </p>
                      </div>
                    </div>

                    <div className="reservationInfo">
                      <div>
                        <span>Cel rezerwacji</span>
                        <strong>{reservation.title}</strong>
                      </div>

                      <div>
                        <span>Data</span>
                        <strong>{formatDate(reservation.startTime)}</strong>
                      </div>

                      <div>
                        <span>Godzina</span>
                        <strong>
                          {formatTime(reservation.startTime)} –{' '}
                          {formatTime(reservation.endTime)}
                        </strong>
                      </div>

                      <div>
                        <span>Status</span>

<strong className={getReservationBadgeClass(reservation)}>
  {getReservationDisplayStatus(reservation)}
</strong>

                      </div>
                    </div>

                    <div className="reservationActions">
                      {canCancelReservation(reservation) ? (
                        <button
                          type="button"
                          className="cancelReservationBtn"
                          onClick={() => handleCancelReservation(reservation)}
                        >
                          Anuluj rezerwację
                        </button>
                      ) : (
                        <span className="actionUnavailable">
                          {reservation.status === 'Anulowana'
                            ? 'Rezerwacja anulowana'
                            : 'Nie można już anulować'}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}

        {activeView === 'reports' && (
  <>
    <header className="topbar">
      <div>
        <h1>Raporty</h1>
        <p>Podsumowanie wykorzystania sal w systemie.</p>
      </div>

<div className="reportActions">
  <button type="button" onClick={loadRoomUsageReport}>
    Odśwież raport
  </button>

  <button type="button" onClick={exportRoomUsageReportToCsv}>
    Eksport CSV
  </button>

  <button type="button" onClick={exportRoomUsageReportToPdf}>
    Eksport PDF
  </button>
</div>

    </header>

    {reportError && (
      <div className="pageMessage errorMessage">{reportError}</div>
    )}

    {reportLoading ? (
      <div className="emptyState">Pobieranie raportu...</div>
    ) : roomUsageReport.length === 0 ? (
      <div className="emptyState">
        Brak danych raportowych do wyświetlenia.
      </div>
    ) : (
      <section className="reportCard">
        <div className="reportSummary">
          <div>
            <span>Liczba sal</span>
            <strong>{roomUsageReport.length}</strong>
          </div>

          <div>
            <span>Wszystkie rezerwacje</span>
            <strong>
              {roomUsageReport.reduce(
                (sum, room) => sum + room.totalReservations,
                0
              )}
            </strong>
          </div>

          <div>
            <span>Nadchodzące rezerwacje</span>
            <strong>
              {roomUsageReport.reduce(
                (sum, room) => sum + room.upcomingReservations,
                0
              )}
            </strong>
          </div>

          <div>
            <span>Zakończone rezerwacje</span>
            <strong>
              {roomUsageReport.reduce(
                (sum, room) => sum + room.finishedReservations,
                0
              )}
            </strong>
          </div>

          <div>
            <span>Anulowane rezerwacje</span>
            <strong>
              {roomUsageReport.reduce(
                (sum, room) => sum + room.cancelledReservations,
                0
              )}
            </strong>
          </div>
        </div>

        <div className="reportTableWrapper">
          <table className="reportTable">
            <thead>
              <tr>
                <th>Sala</th>
                <th>Nazwa</th>
                <th>Budynek</th>
                <th>Pojemność</th>
                <th>Wszystkie</th>
                <th>Nadchodzące</th>
                <th>Zakończone</th>
                <th>Anulowane</th>
              </tr>
            </thead>

            <tbody>
              {roomUsageReport.map((room) => (
                <tr key={room.roomId}>
                  <td>{room.roomNumber}</td>
                  <td>{room.roomName}</td>
                  <td>{room.building}</td>
                  <td>{room.capacity}</td>
                  <td>{room.totalReservations}</td>
                  <td>{room.upcomingReservations}</td>
                  <td>{room.finishedReservations}</td>
                  <td>{room.cancelledReservations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )}
  </>
)}

        {activeView === 'schedule' && (
          <>
            <header className="topbar">
              <div>
                <h1>Kalendarz</h1>
                <p>Miesięczny podgląd zajętości sal.</p>
              </div>

              <div className="calendarTopActions">
                <button type="button" onClick={goToPreviousMonth}>
                  ‹ Poprzedni
                </button>

                <input
                  type="month"
                  value={calendarMonth}
                  onChange={(e) => setCalendarMonth(e.target.value)}
                />

                <button type="button" onClick={goToNextMonth}>
                  Następny ›
                </button>
              </div>
            </header>

            {calendarError && (
              <div className="pageMessage errorMessage">{calendarError}</div>
            )}

            <section className="calendarFilters">
              <select
                value={calendarBuilding}
                onChange={(e) => setCalendarBuilding(e.target.value)}
              >
                <option value="all">Budynek: wszystkie</option>
                <option value="P">Budynek P</option>
              </select>

              <select
                value={calendarRoomType}
                onChange={(e) => setCalendarRoomType(e.target.value)}
              >
                <option value="all">Typ sali: wszystkie</option>
                <option value="Sala ćwiczeniowa">Sala ćwiczeniowa</option>
                <option value="Laboratorium komputerowe">
                  Laboratorium komputerowe
                </option>
                <option value="Sala wykładowa">Sala wykładowa</option>
                <option value="Aula">Aula</option>
              </select>

              <select
                value={calendarRoomId}
                onChange={(e) => setCalendarRoomId(e.target.value)}
              >
                <option value="all">Sala: wszystkie</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.roomNumber} — {room.name}
                  </option>
                ))}
              </select>
            </section>

            <section className="calendarEquipmentFilter">
              <h3>Wyposażenie w sali</h3>

              <div className="equipmentOptions">
                {equipmentOptions.map((equipment) => (
                  <label
                    className="checkboxItem"
                    key={`calendar-${equipment}`}
                  >
                    <input
                      type="checkbox"
                      checked={calendarEquipment.includes(equipment)}
                      onChange={() =>
                        handleCalendarEquipmentChange(equipment)
                      }
                    />
                    <span>{equipment}</span>
                  </label>
                ))}
              </div>
            </section>

            {calendarLoading ? (
              <div className="emptyState">Pobieranie kalendarza...</div>
            ) : (
              <section className="calendarCard">
                <div className="calendarWeekdays">
                  <div>Pon</div>
                  <div>Wt</div>
                  <div>Śr</div>
                  <div>Czw</div>
                  <div>Pt</div>
                  <div>Sob</div>
                  <div>Nd</div>
                </div>

                <div className="calendarGrid">
                  {monthDays.map((day, index) => {
                    if (!day) {
                      return (
                        <div
                          className="calendarDay emptyDay"
                          key={`empty-${index}`}
                        ></div>
                      );
                    }

                    const dayReservations = getReservationsForDay(day);
                    const isToday =
                      formatCalendarDateKey(day) ===
                      formatCalendarDateKey(new Date());

                    return (
                      <div
                        className={`calendarDay ${
                          isToday ? 'todayDay' : ''
                        }`}
                        key={formatCalendarDateKey(day)}
                      >
                        <div className="calendarDayHeader">
                          <span>{day.getDate()}</span>

                          {dayReservations.length > 0 && (
                            <strong>{dayReservations.length} rez.</strong>
                          )}
                        </div>

                        <div className="calendarEvents">
                          {dayReservations.length === 0 ? (
                            <p className="noCalendarEvents">
                              Brak rezerwacji
                            </p>
                          ) : (
                            dayReservations.map((reservation) => (
                              <div
                                className="calendarEvent"
                                key={reservation.id}
                              >
                                <strong>
                                  {formatTime(reservation.startTime)}–
                                  {formatTime(reservation.endTime)}
                                </strong>

                                <span>
                                  {reservation.room.roomNumber} •{' '}
                                  {reservation.title}
                                </span>

                                <small>
                                  {reservation.user?.name || 'Użytkownik'}
                                </small>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;