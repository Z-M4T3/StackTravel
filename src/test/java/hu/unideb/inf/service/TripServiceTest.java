package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.TripNotFoundException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.TripDto;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.repository.TripRepository;
import hu.unideb.inf.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentMatchers;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.lenient;

@ExtendWith(MockitoExtension.class)
class TripServiceTest {

    @Mock
    private TripRepository tripRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private MessageSource messageSource;

    @Mock
    private EntityMapper mapper;

    private TripService tripService;



    @BeforeEach
    void setUp() {
        tripService = new TripService(tripRepository, userRepository, messageSource, mapper);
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
    void createSavesMappedTripAndReturnsMappedDto() {
        Integer userId = 7;
        TripDto inputDto = tripDto(null, "Nyari utazas", null, LocalDateTime.of(2026, 6, 1, 10, 0),
                LocalDateTime.of(2026, 6, 10, 18, 0));
        Trip mappedTrip = trip(null, "Nyari utazas", null, inputDto.getStartDate(), inputDto.getEndDate());
        Trip savedTrip = trip(42, "Nyari utazas", "randomKey123", inputDto.getStartDate(), inputDto.getEndDate());
        TripDto resultDto = tripDto(42, "Nyari utazas", "randomKey123", inputDto.getStartDate(), inputDto.getEndDate());

        when(userRepository.findById(userId)).thenReturn(Optional.of(new User()));
        when(mapper.dtoToTrip(inputDto)).thenReturn(mappedTrip);
        when(tripRepository.save(mappedTrip)).thenReturn(savedTrip);
        when(mapper.tripToDto(savedTrip)).thenReturn(resultDto);

        TripDto result = tripService.create(userId, inputDto);

        assertSame(resultDto, result);
        org.junit.jupiter.api.Assertions.assertNotNull(mappedTrip.getPublicKey());
        org.junit.jupiter.api.Assertions.assertFalse(mappedTrip.getPublicKey().isBlank());
        org.junit.jupiter.api.Assertions.assertNotEquals("Nyari utazas", mappedTrip.getPublicKey());
        verify(tripRepository).save(mappedTrip);
        verify(mapper).dtoToTrip(inputDto);
        verify(mapper).tripToDto(savedTrip);
    }

    @Test
    void createThrowsWhenUserDoesNotExist() {
        Integer userId = 99;
        TripDto inputDto = tripDto(null, "Utazas", null, LocalDateTime.now(), LocalDateTime.now().plusDays(1));
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        UserNotFoundException exception = assertThrows(
                UserNotFoundException.class,
                () -> tripService.create(userId, inputDto));

        assertEquals("user.not-found:[99]", exception.getMessage());
        verify(tripRepository, never()).save(org.mockito.ArgumentMatchers.any(Trip.class));
        verify(mapper, never()).dtoToTrip(org.mockito.ArgumentMatchers.any(TripDto.class));
    }

    @Test
    void getByIdReturnsMappedTrip() {
        Integer tripId = 12;
        Trip trip = trip(tripId, "Roma", "PUBLIC", LocalDateTime.now(), LocalDateTime.now().plusDays(3));
        TripDto expectedDto = tripDto(tripId, "Roma", "PUBLIC", trip.getStartDate(), trip.getEndDate());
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
        Trip trip = trip(tripId, "Torlendo", "DELETE-ME", LocalDateTime.now(), LocalDateTime.now().plusDays(2));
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
        Trip existingTrip = trip(tripId, "Regi nev", "OLD-KEY", oldStart, oldEnd);

        LocalDateTime newStart = LocalDateTime.of(2026, 7, 15, 9, 30);
        LocalDateTime newEnd = LocalDateTime.of(2026, 7, 22, 17, 45);
        TripDto inputDto = tripDto(tripId, "Uj nev", null, newStart, newEnd);
        TripDto expectedDto = tripDto(tripId, "Uj nev", "OLD-KEY", newStart, newEnd);

        when(tripRepository.findById(tripId)).thenReturn(Optional.of(existingTrip));
        when(tripRepository.save(existingTrip)).thenReturn(existingTrip);
        when(mapper.tripToDto(existingTrip)).thenReturn(expectedDto);

        TripDto result = tripService.update(tripId, inputDto);

        assertSame(expectedDto, result);
        assertEquals("Uj nev", existingTrip.getName());
        assertEquals("OLD-KEY", existingTrip.getPublicKey());
        assertEquals(newStart, existingTrip.getStartDate());
        assertEquals(newEnd, existingTrip.getEndDate());
        verify(tripRepository).save(existingTrip);
        verify(mapper).tripToDto(existingTrip);
    }

    @Test
    void updateThrowsWhenTripDoesNotExist() {
        Integer tripId = 406;
        TripDto inputDto = tripDto(null, "UPDATED", null, LocalDateTime.now(), LocalDateTime.now().plusDays(1));
        when(tripRepository.findById(tripId)).thenReturn(Optional.empty());

        TripNotFoundException exception = assertThrows(
                TripNotFoundException.class,
                () -> tripService.update(tripId, inputDto));

        assertEquals("trip.not-found:[406]", exception.getMessage());
        verify(tripRepository, never()).save(org.mockito.ArgumentMatchers.any(Trip.class));
        verify(mapper, never()).tripToDto(org.mockito.ArgumentMatchers.any(Trip.class));
    }

    private static TripDto tripDto(Integer id, String name, String publicKey,
                                   LocalDateTime startDate, LocalDateTime endDate) {
        TripDto dto = new TripDto();
        dto.setId(id);
        dto.setName(name);
        dto.setPublicKey(publicKey);
        dto.setStartDate(startDate);
        dto.setEndDate(endDate);
        return dto;
    }

    private static Trip trip(Integer id, String name, String publicKey,
                             LocalDateTime startDate, LocalDateTime endDate) {
        Trip trip = new Trip();
        trip.setId(id);
        trip.setName(name);
        trip.setPublicKey(publicKey);
        trip.setStartDate(startDate);
        trip.setEndDate(endDate);
        return trip;
    }
}