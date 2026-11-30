package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.TripCardDto;
import hu.unideb.inf.model.dto.TripDto;
import hu.unideb.inf.service.TripCardService;
import hu.unideb.inf.service.TripService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TripRestControllerTest {
    @Mock TripService tripService;
    @Mock TripCardService tripCardService;

    private TripRestController controller;
    private final Jwt jwt = Jwt.withTokenValue("token").header("alg", "none").subject("42").build();

    @BeforeEach
    void setUp() {
        controller = new TripRestController(tripService, tripCardService);
    }

    @Test
    void createUsesAuthenticatedUserIdAndReturnsCreatedTrip() {
        TripDto request = new TripDto();
        TripDto result = new TripDto();
        when(tripService.create(42, request)).thenReturn(result);

        assertSame(result, controller.create(jwt, request));
        verify(tripService).create(42, request);
    }

    @Test
    void getByIdReturnsTripFromService() {
        TripDto result = new TripDto();
        when(tripService.getById(7)).thenReturn(result);

        assertSame(result, controller.getById(jwt, 7));
        verify(tripService).getById(7);
    }

    @Test
    void getAllCardsAddedToTripReturnsCardsFromService() {
        List<TripCardDto> result = List.of(new TripCardDto());
        when(tripCardService.getAllCardsAddedToTrip(7)).thenReturn(result);

        assertSame(result, controller.getAllCardsAddedToTrip(jwt, 7));
        verify(tripCardService).getAllCardsAddedToTrip(7);
    }

    @Test
    void updatePassesTripIdAndRequestToService() {
        TripDto request = new TripDto();
        TripDto result = new TripDto();
        when(tripService.update(7, request)).thenReturn(result);

        assertSame(result, controller.update(jwt, 7, request));
        verify(tripService).update(7, request);
    }

    @Test
    void deleteDelegatesTripIdToService() {
        controller.delete(jwt, 7);

        verify(tripService).delete(7);
    }

    @Test
    void deleteCardFromTripDelegatesBothIds() {
        controller.delete(jwt, 7, 9);

        verify(tripCardService).deleteCardFromTrip(7, 9);
    }
}
