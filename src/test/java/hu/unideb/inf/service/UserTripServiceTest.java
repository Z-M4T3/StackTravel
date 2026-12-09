package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.InvalidPermissionLevelException;
import hu.unideb.inf.exceptions.TripNotFoundException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.exceptions.UserTripNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.UserTripDto;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.model.entity.UserTrip;
import hu.unideb.inf.repository.TripRepository;
import hu.unideb.inf.repository.UserRepository;
import hu.unideb.inf.repository.UserTripRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserTripServiceTest {
    @Mock TripRepository tripRepository;
    @Mock UserRepository userRepository;
    @Mock UserTripRepository userTripRepository;
    @Mock EntityMapper mapper;
    @Mock MessageSource messageSource;

    private UserTripService service;

    @BeforeEach
    void setUp() {
        service = new UserTripService(tripRepository, userRepository, userTripRepository,
                mapper, messageSource);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void addTripToUserCreatesViewerAssignment() {
        User user = new User();
        user.setId(2);
        Trip trip = new Trip();
        trip.setId(1);
        UserTrip saved = new UserTrip();
        UserTripDto dto = new UserTripDto();
        dto.setUserId(2);
        dto.setTripId(1);
        when(tripRepository.findById(1)).thenReturn(Optional.of(trip));
        when(userRepository.findById(2)).thenReturn(Optional.of(user));
        when(userTripRepository.save(any(UserTrip.class))).thenReturn(saved);
        when(mapper.userTripToDto(saved)).thenReturn(dto);

        assertSame(dto, service.addTripToUser(2, 1));
        verify(userTripRepository).save(argThat(ut ->
                ut.getTrip() == trip && ut.getUser() == user
                        && "VIEWER".equals(ut.getPermissionLevel())));
    }

    @Test
    void getUserTripReturnsFoundAssignment() {
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        UserTrip assignment = new UserTrip();
        UserTripDto dto = new UserTripDto();
        when(userTripRepository.findById(new UserTrip.Id(1, 2)))
                .thenReturn(Optional.of(assignment));
        when(mapper.userTripToDto(assignment)).thenReturn(dto);

        assertSame(dto, service.getUserTrip(2, 1));
        verify(userTripRepository).findById(new UserTrip.Id(1, 2));
    }

    @Test
    void getUserTripThrowsWhenAssignmentDoesNotExist() {
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(userTripRepository.findById(new UserTrip.Id(1, 2)))
                .thenReturn(Optional.empty());

        assertThrows(UserTripNotFoundException.class, () -> service.getUserTrip(2, 1));
    }

    @Test
    void getAllUserTripMapsAssignments() {
        User user = new User();
        user.setId(2);
        UserTrip assignment = new UserTrip();
        UserTripDto dto = new UserTripDto();
        when(userRepository.findById(2)).thenReturn(Optional.of(user));
        when(userTripRepository.findByUser(user)).thenReturn(List.of(assignment));
        when(mapper.userTripToDto(assignment)).thenReturn(dto);

        assertEquals(List.of(dto), service.getAllUserTrip(2));
    }

    @Test
    void modifyPermissionLevelUpdatesToEditor() {
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        UserTrip assignment = new UserTrip();
        assignment.setPermissionLevel("VIEWER");
        UserTripDto dto = new UserTripDto();
        when(userTripRepository.findById(any(UserTrip.Id.class))).thenReturn(Optional.of(assignment));
        when(userTripRepository.save(assignment)).thenReturn(assignment);
        when(mapper.userTripToDto(assignment)).thenReturn(dto);

        assertSame(dto, service.modifyPermissionLevelOnTrip(2, 1, "editor"));
        assertEquals("EDITOR", assignment.getPermissionLevel());
        verify(userTripRepository).findById(new UserTrip.Id(1, 2));
    }

    @Test
    void modifyPermissionRejectsInvalidLevel() {
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        when(userTripRepository.findById(any(UserTrip.Id.class)))
                .thenReturn(Optional.of(new UserTrip()));

        assertThrows(InvalidPermissionLevelException.class,
                () -> service.modifyPermissionLevelOnTrip(2, 1, "ADMIN"));
    }

    @Test
    void modifyPermissionRejectsNullLevel() {
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));

        assertThrows(InvalidPermissionLevelException.class,
                () -> service.modifyPermissionLevelOnTrip(2, 1, null));
        verifyNoInteractions(userTripRepository);
    }

    @Test
    void deleteTripFromUserDeletesAssignment() {
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        UserTrip assignment = new UserTrip();
        when(userTripRepository.findById(any(UserTrip.Id.class))).thenReturn(Optional.of(assignment));

        service.deleteTripFromUser(2, 1);
        verify(userTripRepository).delete(assignment);
        verify(userTripRepository).findById(new UserTrip.Id(1, 2));
    }

    @Test
    void missingUserThrowsNotFoundException() {
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        when(userRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(UserNotFoundException.class, () -> service.addTripToUser(404, 1));
    }

    @Test
    void missingTripThrowsNotFoundException() {
        when(tripRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(TripNotFoundException.class, () -> service.addTripToUser(2, 404));
    }

    @Test
    void missingAssignmentThrowsNotFoundException() {
        when(userRepository.findById(2)).thenReturn(Optional.of(new User()));
        when(tripRepository.findById(1)).thenReturn(Optional.of(new Trip()));
        when(userTripRepository.findById(any(UserTrip.Id.class))).thenReturn(Optional.empty());
        assertThrows(UserTripNotFoundException.class,
                () -> service.modifyPermissionLevelOnTrip(2, 1, "EDITOR"));
    }
}
