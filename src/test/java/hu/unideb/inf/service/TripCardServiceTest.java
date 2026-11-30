package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.CardAlreadyInTripException;
import hu.unideb.inf.exceptions.CardDayDoesntFitIntoTripException;
import hu.unideb.inf.exceptions.CardNotFoundException;
import hu.unideb.inf.exceptions.TripCardNotFoundException;
import hu.unideb.inf.exceptions.TripNotFoundException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.AddCardRequest;
import hu.unideb.inf.model.dto.TripCardDto;
import hu.unideb.inf.model.entity.Card;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.TripCard;
import hu.unideb.inf.repository.CardRepository;
import hu.unideb.inf.repository.TripCardRepository;
import hu.unideb.inf.repository.TripRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TripCardServiceTest {
    @Mock TripCardRepository tripCardRepository;
    @Mock TripRepository tripRepository;
    @Mock CardRepository cardRepository;
    @Mock CardService cardService;
    @Mock EntityMapper mapper;
    @Mock MessageSource messageSource;

    private TripCardService service;

    @BeforeEach
    void setUp() {
        service = new TripCardService(tripCardRepository, tripRepository, cardRepository,
                cardService, mapper, messageSource);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void addCardToTripCreatesAndReturnsTripCard() {
        Trip trip = trip(1, 2);
        Card card = new Card();
        card.setId(7);
        AddCardRequest request = new AddCardRequest();
        request.setCardId(7);
        request.setCardDay(2);
        request.setStartTime(LocalDateTime.of(2026, 6, 2, 10, 0));
        request.setDuration(60);
        TripCard saved = new TripCard();
        TripCardDto dto = new TripCardDto(1, 7, 2, request.getStartTime(), 60);
        when(tripRepository.findById(1)).thenReturn(Optional.of(trip));
        when(cardService.getOrCreateEntity(7, null)).thenReturn(card);
        when(tripCardRepository.existsById(any(TripCard.Id.class))).thenReturn(false);
        when(tripCardRepository.save(any(TripCard.class))).thenReturn(saved);
        when(mapper.tripCardToDto(saved)).thenReturn(dto);

        assertSame(dto, service.addCardToTrip(request, 1));
        verify(tripCardRepository).save(argThat(tc ->
                tc.getTrip() == trip && tc.getCard() == card
                        && tc.getCardDay() == 2 && tc.getDuration() == 60));
    }

    @Test
    void addCardRejectsDayOutsideTrip() {
        Trip trip = trip(1, 2);
        AddCardRequest request = new AddCardRequest();
        request.setCardId(7);
        request.setCardDay(3);
        when(tripRepository.findById(1)).thenReturn(Optional.of(trip));

        assertThrows(CardDayDoesntFitIntoTripException.class,
                () -> service.addCardToTrip(request, 1));
        verifyNoInteractions(cardService);
    }

    @Test
    void addCardRejectsDuplicateTripCard() {
        Trip trip = trip(1, 5);
        Card card = new Card();
        card.setId(7);
        AddCardRequest request = new AddCardRequest();
        request.setCardId(7);
        request.setCardDay(1);
        when(tripRepository.findById(1)).thenReturn(Optional.of(trip));
        when(cardService.getOrCreateEntity(7, null)).thenReturn(card);
        when(tripCardRepository.existsById(any(TripCard.Id.class))).thenReturn(true);

        assertThrows(CardAlreadyInTripException.class, () -> service.addCardToTrip(request, 1));
        verify(tripCardRepository, never()).save(any(TripCard.class));
    }

    @Test
    void getAllCardsVerifiesTripAndMapsList() {
        Trip trip = trip(1, 3);
        TripCard tripCard = new TripCard();
        TripCardDto dto = new TripCardDto(1, 7, 1, null, 30);
        when(tripRepository.findById(1)).thenReturn(Optional.of(trip));
        when(tripCardRepository.findByIdTripId(1)).thenReturn(List.of(tripCard));
        when(mapper.tripCardToDto(tripCard)).thenReturn(dto);

        assertEquals(List.of(dto), service.getAllCardsAddedToTrip(1));
    }

    @Test
    void updateCardInTripChangesFieldsAndSaves() {
        Trip trip = trip(1, 5);
        TripCard tripCard = new TripCard();
        tripCard.setTrip(trip);
        tripCard.setCardDay(1);
        TripCardDto dto = new TripCardDto(1, 7, 3, LocalDateTime.of(2026, 6, 3, 12, 0), 45);
        TripCardDto result = dto;
        when(tripCardRepository.findById(any(TripCard.Id.class))).thenReturn(Optional.of(tripCard));
        when(tripCardRepository.save(tripCard)).thenReturn(tripCard);
        when(mapper.tripCardToDto(tripCard)).thenReturn(result);

        assertSame(result, service.updateCardInTrip(1, 7, dto));
        assertEquals(3, tripCard.getCardDay());
        assertEquals(45, tripCard.getDuration());
    }

    @Test
    void updateCardInTripRejectsCardDayOutsideTrip() {
        TripCard tripCard = new TripCard();
        tripCard.setTrip(trip(1, 5));
        TripCardDto dto = new TripCardDto(1, 7, 6, null, 45);
        when(tripCardRepository.findById(any(TripCard.Id.class)))
                .thenReturn(Optional.of(tripCard));

        assertThrows(CardDayDoesntFitIntoTripException.class,
                () -> service.updateCardInTrip(1, 7, dto));

        verify(tripCardRepository, never()).save(any(TripCard.class));
    }

    @Test
    void deleteCardDeletesExistingTripCard() {
        TripCard tripCard = new TripCard();
        when(tripCardRepository.findById(any(TripCard.Id.class))).thenReturn(Optional.of(tripCard));

        service.deleteCardFromTrip(1, 7);
        verify(tripCardRepository).delete(tripCard);
    }

    @Test
    void missingTripThrowsTripNotFoundException() {
        when(tripRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(TripNotFoundException.class,
                () -> service.getAllCardsAddedToTrip(404));
    }

    @Test
    void missingTripCardThrowsTripCardNotFoundException() {
        when(tripCardRepository.findById(any(TripCard.Id.class))).thenReturn(Optional.empty());
        assertThrows(TripCardNotFoundException.class,
                () -> service.deleteCardFromTrip(1, 404));
    }

    @Test
    void unusedFindCardOrThrowHelperThrowsWhenCardDoesNotExist() {
        when(cardRepository.findById(404)).thenReturn(Optional.empty());

        assertThrows(CardNotFoundException.class,
                () -> ReflectionTestUtils.invokeMethod(
                        service, "findCardOrThrow", Integer.valueOf(404)));
    }

    private static Trip trip(int id, int dayCount) {
        Trip trip = new Trip();
        trip.setId(id);
        trip.setStartDate(LocalDateTime.of(2026, 6, 1, 8, 0));
        trip.setEndDate(trip.getStartDate().plusDays(dayCount - 1).withHour(20));
        return trip;
    }
}
