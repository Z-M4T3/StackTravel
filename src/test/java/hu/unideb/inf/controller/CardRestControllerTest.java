package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.AddCardRequest;
import hu.unideb.inf.model.dto.CardDto;
import hu.unideb.inf.model.dto.TripCardDto;
import hu.unideb.inf.service.CardService;
import hu.unideb.inf.service.TripCardService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardRestControllerTest {
    @Mock CardService cardService;
    @Mock TripCardService tripCardService;

    private CardRestController controller;

    @BeforeEach
    void setUp() {
        controller = new CardRestController(cardService, tripCardService);
    }

    @Test
    void createReturnsCreatedCard() {
        CardDto request = new CardDto();
        CardDto result = new CardDto();
        when(cardService.create(request)).thenReturn(result);

        assertSame(result, controller.create(request));
        verify(cardService).create(request);
    }

    @Test
    void addCardToTripPassesRequestAndTripId() {
        AddCardRequest request = new AddCardRequest();
        TripCardDto result = new TripCardDto();
        when(tripCardService.addCardToTrip(request, 5)).thenReturn(result);

        assertSame(result, controller.addCardToTrip(request, 5));
        verify(tripCardService).addCardToTrip(request, 5);
    }

    @Test
    void getByIdReturnsCardFromService() {
        CardDto result = new CardDto();
        when(cardService.getById(8)).thenReturn(result);

        assertSame(result, controller.getById(8));
        verify(cardService).getById(8);
    }

    @Test
    void getByCategoryPassesCategoryCountAndDestination() {
        List<CardDto> result = List.of(new CardDto());
        when(cardService.getNCardsWithCategory(3, "CITY", "Debrecen")).thenReturn(result);

        assertSame(result, controller.getByCategory("CITY", 3, "Debrecen"));
        verify(cardService).getNCardsWithCategory(3, "CITY", "Debrecen");
    }

    @Test
    void updateCardInTripPassesIdsAndDto() {
        TripCardDto request = new TripCardDto();
        TripCardDto result = new TripCardDto();
        when(tripCardService.updateCardInTrip(5, 8, request)).thenReturn(result);

        assertSame(result, controller.updateCardInTrip(5, 8, request));
        verify(tripCardService).updateCardInTrip(5, 8, request);
    }

    @Test
    void deleteDelegatesCardIdToService() {
        controller.delete(8);

        verify(cardService).deleteById(8);
    }
}
