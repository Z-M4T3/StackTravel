package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.TripNotFoundException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.mapper.EntityMapperImpl;
import hu.unideb.inf.model.dto.TripDto;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.model.entity.UserTrip;
import hu.unideb.inf.repository.TripRepository;
import hu.unideb.inf.repository.UserRepository;
import hu.unideb.inf.repository.UserTripRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentMatchers;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class TripServiceTest {

    @Mock
    private TripRepository tripRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserTripRepository userTripRepository;

    @Mock
    private MessageSource messageSource;

    @Mock
    private EntityMapper mapper;

    private TripService tripService;



    @BeforeEach
    void setUp() {
        tripService = new TripService(tripRepository, userRepository, userTripRepository, messageSource, mapper);
        lenient().when(messageSource.getMessage(
                        ArgumentMatchers.anyString(),
                        ArgumentMatchers.any(),
                        ArgumentMatchers.any(Locale.class)))
                .thenAnswer(invocation -> {
                    Object[] args = invocation.getArgument(1);
                    return invocation.getArgument(0) + ":" + Arrays.toString(args);
                });
    }

    @Test
    void createPersistsAllTripFieldsAndCreatesOwnerMembership() {
        Integer userId = 7;
        User user = new User();
        user.setId(userId);
        LocalDateTime startDate = LocalDateTime.of(2026, 6, 1, 10, 0);
        LocalDateTime endDate = LocalDateTime.of(2026, 6, 10, 18, 0);
        LocalDateTime createdAt = LocalDateTime.of(2026, 5, 15, 9, 30);
        TripDto inputDto = tripDto(999, "client-key-must-be-ignored", startDate, endDate);
        inputDto.setName(" New trip ");
        inputDto.setCreatedAt(createdAt);
        AtomicReference<Integer> idBeforePersistence = new AtomicReference<>();
        EntityMapper realMapper = new EntityMapperImpl();
        TripService serviceWithRealMapper = new TripService(
                tripRepository, userRepository, userTripRepository, messageSource, realMapper);

        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(tripRepository.save(ArgumentMatchers.any(Trip.class)))
                .thenAnswer(invocation -> {
                    Trip tripToSave = invocation.getArgument(0);
                    idBeforePersistence.set(tripToSave.getId());
                    tripToSave.setId(42);
                    return tripToSave;
                });
        when(userTripRepository.save(org.mockito.ArgumentMatchers.any(UserTrip.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        TripDto result = serviceWithRealMapper.create(userId, inputDto);

        ArgumentCaptor<Trip> tripCaptor = ArgumentCaptor.forClass(Trip.class);
        ArgumentCaptor<UserTrip> membershipCaptor = ArgumentCaptor.forClass(UserTrip.class);
        var saveOrder = inOrder(tripRepository, userTripRepository);
        saveOrder.verify(tripRepository).save(tripCaptor.capture());
        saveOrder.verify(userTripRepository).save(membershipCaptor.capture());

        Trip persistedTrip = tripCaptor.getValue();
        assertNull(idBeforePersistence.get(), "The client-supplied ID must not be persisted");
        assertEquals(42, persistedTrip.getId());
        assertEquals("New trip", persistedTrip.getName());
        assertNotNull(persistedTrip.getPublicKey());
        assertFalse(persistedTrip.getPublicKey().isBlank());
        assertEquals(startDate, persistedTrip.getStartDate());
        assertEquals(endDate, persistedTrip.getEndDate());
        assertEquals(createdAt, persistedTrip.getCreatedAt());

        UserTrip persistedMembership = membershipCaptor.getValue();
        assertEquals(new UserTrip.Id(persistedTrip.getId(), userId), persistedMembership.getId());
        assertSame(persistedTrip, persistedMembership.getTrip());
        assertSame(user, persistedMembership.getUser());
        assertEquals("OWNER", persistedMembership.getPermissionLevel());

        assertEquals(persistedTrip.getId(), result.getId());
        assertEquals(persistedTrip.getName(), result.getName());
        assertEquals(persistedTrip.getPublicKey(), result.getPublicKey());
        assertEquals(persistedTrip.getStartDate(), result.getStartDate());
        assertEquals(persistedTrip.getEndDate(), result.getEndDate());
        assertEquals(persistedTrip.getCreatedAt(), result.getCreatedAt());
    }

    @Test
    void createThrowsWhenUserDoesNotExist() {
        Integer userId = 99;
        TripDto inputDto = tripDto(null, "NEW", LocalDateTime.now(), LocalDateTime.now().plusDays(1));
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        UserNotFoundException exception = assertThrows(
                UserNotFoundException.class,
                () -> tripService.create(userId, inputDto));

        assertEquals("user.not-found:[99]", exception.getMessage());
        verify(tripRepository, never()).save(org.mockito.ArgumentMatchers.any(Trip.class));
        verifyNoInteractions(userTripRepository);
        verify(mapper, never()).dtoToTrip(org.mockito.ArgumentMatchers.any(TripDto.class));
    }

    @Test
    void createWithNullNameStillPersistsGeneratedPublicKey() {
        Integer userId = 8;
        User user = new User();
        user.setId(userId);
        TripDto input = tripDto(null, null, null, null);
        Trip mappedTrip = trip(null, null, null, null);
        Trip savedTrip = trip(43, null, null, null);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(mapper.dtoToTrip(input)).thenReturn(mappedTrip);
        when(tripRepository.save(mappedTrip)).thenReturn(savedTrip);
        when(mapper.tripToDto(savedTrip)).thenReturn(new TripDto());

        tripService.create(userId, input);

        assertNull(mappedTrip.getName());
        assertNotNull(mappedTrip.getPublicKey());
        assertFalse(mappedTrip.getPublicKey().isBlank());
        verify(tripRepository).save(mappedTrip);
    }

    @Test
    void getByIdReturnsMappedTrip() {
        Integer tripId = 12;
        Trip trip = trip(tripId, "PUBLIC", LocalDateTime.now(), LocalDateTime.now().plusDays(3));
        TripDto expectedDto = tripDto(tripId, "PUBLIC", trip.getStartDate(), trip.getEndDate());
        when(tripRepository.findById(tripId)).thenReturn(Optional.of(trip));
        when(mapper.tripToDto(trip)).thenReturn(expectedDto);

        TripDto result = tripService.getById(tripId);

        assertSame(expectedDto, result);
        verify(mapper).tripToDto(trip);
    }

    @Test
    void getByIdThrowsWhenTripDoesNotExist() {
        Integer tripId = 404;
        when(tripRepository.findById(tripId)).thenReturn(Optional.empty());

        TripNotFoundException exception = assertThrows(
                TripNotFoundException.class,
                () -> tripService.getById(tripId));

        assertEquals("trip.not-found:[404]", exception.getMessage());
        verify(mapper, never()).tripToDto(org.mockito.ArgumentMatchers.any(Trip.class));
    }

    @Test
    void deleteDeletesExistingTrip() {
        Integer tripId = 15;
        Trip trip = trip(tripId, "DELETE-ME", LocalDateTime.now(), LocalDateTime.now().plusDays(2));
        when(tripRepository.findById(tripId)).thenReturn(Optional.of(trip));

        tripService.delete(tripId);

        verify(tripRepository).delete(trip);
    }

    @Test
    void deleteThrowsWhenTripDoesNotExist() {
        Integer tripId = 405;
        when(tripRepository.findById(tripId)).thenReturn(Optional.empty());

        TripNotFoundException exception = assertThrows(
                TripNotFoundException.class,
                () -> tripService.delete(tripId));

        assertEquals("trip.not-found:[405]", exception.getMessage());
        verify(tripRepository, never()).delete(org.mockito.ArgumentMatchers.any(Trip.class));
    }

    @Test
    void updateModifiesAndSavesExistingTrip() {
        Integer tripId = 20;
        LocalDateTime oldStart = LocalDateTime.of(2026, 1, 1, 8, 0);
        LocalDateTime oldEnd = LocalDateTime.of(2026, 1, 5, 20, 0);
        Trip existingTrip = trip(tripId, "OLD", oldStart, oldEnd);

        LocalDateTime newStart = LocalDateTime.of(2026, 7, 15, 9, 30);
        LocalDateTime newEnd = LocalDateTime.of(2026, 7, 22, 17, 45);
        TripDto inputDto = tripDto(tripId, null, newStart, newEnd);
        inputDto.setName(" Updated trip ");
        TripDto expectedDto = tripDto(tripId, "OLD", newStart, newEnd);
        expectedDto.setName("Updated trip");

        when(tripRepository.findById(tripId)).thenReturn(Optional.of(existingTrip));
        when(tripRepository.save(existingTrip)).thenReturn(existingTrip);
        when(mapper.tripToDto(existingTrip)).thenReturn(expectedDto);

        TripDto result = tripService.update(tripId, inputDto);

        assertSame(expectedDto, result);
        assertEquals("Updated trip", existingTrip.getName());
        assertEquals("OLD", existingTrip.getPublicKey());
        assertEquals(newStart, existingTrip.getStartDate());
        assertEquals(newEnd, existingTrip.getEndDate());
        verify(tripRepository).save(existingTrip);
        verify(mapper).tripToDto(existingTrip);
    }

    @Test
    void updateKeepsMissingNameAndGeneratesKeyForNullOrBlankExistingKey() {
        LocalDateTime start = LocalDateTime.of(2026, 8, 1, 10, 0);
        LocalDateTime end = LocalDateTime.of(2026, 8, 3, 10, 0);
        Trip nullKeyTrip = trip(21, null, start, end);
        nullKeyTrip.setName("Keep this name");
        Trip blankKeyTrip = trip(22, "  ", start, end);
        blankKeyTrip.setName("Keep this too");
        TripDto nullNameDto = tripDto(21, null, start.plusDays(1), end.plusDays(1));
        TripDto blankNameDto = tripDto(22, null, start.plusDays(2), end.plusDays(2));
        blankNameDto.setName("   ");
        when(tripRepository.findById(21)).thenReturn(Optional.of(nullKeyTrip));
        when(tripRepository.findById(22)).thenReturn(Optional.of(blankKeyTrip));
        when(tripRepository.save(nullKeyTrip)).thenReturn(nullKeyTrip);
        when(tripRepository.save(blankKeyTrip)).thenReturn(blankKeyTrip);
        when(mapper.tripToDto(nullKeyTrip)).thenReturn(new TripDto());
        when(mapper.tripToDto(blankKeyTrip)).thenReturn(new TripDto());

        tripService.update(21, nullNameDto);
        tripService.update(22, blankNameDto);

        assertEquals("Keep this name", nullKeyTrip.getName());
        assertNotNull(nullKeyTrip.getPublicKey());
        assertFalse(nullKeyTrip.getPublicKey().isBlank());
        assertEquals("Keep this too", blankKeyTrip.getName());
        assertNotNull(blankKeyTrip.getPublicKey());
        assertFalse(blankKeyTrip.getPublicKey().isBlank());
        assertEquals(nullNameDto.getStartDate(), nullKeyTrip.getStartDate());
        assertEquals(blankNameDto.getEndDate(), blankKeyTrip.getEndDate());
        verify(tripRepository).save(nullKeyTrip);
        verify(tripRepository).save(blankKeyTrip);
    }

    @Test
    void updateThrowsWhenTripDoesNotExist() {
        Integer tripId = 406;
        TripDto inputDto = tripDto(null, "UPDATED", LocalDateTime.now(), LocalDateTime.now().plusDays(1));
        when(tripRepository.findById(tripId)).thenReturn(Optional.empty());

        TripNotFoundException exception = assertThrows(
                TripNotFoundException.class,
                () -> tripService.update(tripId, inputDto));

        assertEquals("trip.not-found:[406]", exception.getMessage());
        verify(tripRepository, never()).save(org.mockito.ArgumentMatchers.any(Trip.class));
        verify(mapper, never()).tripToDto(org.mockito.ArgumentMatchers.any(Trip.class));
    }

    private static TripDto tripDto(Integer id, String publicKey,
                                   LocalDateTime startDate, LocalDateTime endDate) {
        TripDto dto = new TripDto();
        dto.setId(id);
        dto.setPublicKey(publicKey);
        dto.setStartDate(startDate);
        dto.setEndDate(endDate);
        return dto;
    }

    private static Trip trip(Integer id, String publicKey,
                             LocalDateTime startDate, LocalDateTime endDate) {
        Trip trip = new Trip();
        trip.setId(id);
        trip.setPublicKey(publicKey);
        trip.setStartDate(startDate);
        trip.setEndDate(endDate);
        return trip;
    }
}