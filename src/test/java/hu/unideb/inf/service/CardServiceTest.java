package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.CardNotFoundException;
import hu.unideb.inf.exceptions.InvalidNValueException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.CardDto;
import hu.unideb.inf.model.entity.Card;
import hu.unideb.inf.repository.CardRepository;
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
class CardServiceTest {
    @Mock CardRepository cardRepository;
    @Mock EntityMapper mapper;
    @Mock MessageSource messageSource;

    private CardService service;

    @BeforeEach
    void setUp() {
        service = new CardService(cardRepository, mapper, messageSource);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createSavesAndMapsCard() {
        CardDto dto = new CardDto();
        dto.setName("Museum");
        Card entity = new Card();
        Card saved = new Card();
        saved.setId(5);
        CardDto result = new CardDto();
        result.setId(5);
        when(mapper.dtoToCard(dto)).thenReturn(entity);
        when(cardRepository.save(entity)).thenReturn(saved);
        when(mapper.cardToDto(saved)).thenReturn(result);

        assertSame(result, service.create(dto));
    }

    @Test
    void getOrCreateEntityReturnsExistingCard() {
        Card card = new Card();
        card.setId(3);
        when(cardRepository.findById(3)).thenReturn(Optional.of(card));

        assertSame(card, service.getOrCreateEntity(3, null));
        verify(cardRepository, never()).save(any(Card.class));
    }

    @Test
    void getOrCreateEntityCreatesNewCard() {
        CardDto dto = new CardDto();
        Card entity = new Card();
        when(mapper.dtoToCard(dto)).thenReturn(entity);
        when(cardRepository.save(entity)).thenReturn(entity);

        assertSame(entity, service.getOrCreateEntity(null, dto));
    }

    @Test
    void getOrCreateEntityRequiresCardDataWhenIdMissing() {
        assertThrows(IllegalArgumentException.class, () -> service.getOrCreateEntity(null, null));
    }

    @Test
    void getByIdMapsFoundCard() {
        Card card = new Card();
        card.setId(8);
        CardDto dto = new CardDto();
        dto.setId(8);
        when(cardRepository.findById(8)).thenReturn(Optional.of(card));
        when(mapper.cardToDto(card)).thenReturn(dto);

        assertSame(dto, service.getById(8));
    }

    @Test
    void getNCardsRejectsInvalidN() {
        assertThrows(InvalidNValueException.class, () -> service.getNCardsWithCategory(0, "CITY", "Budapest"));
    }

    @Test
    void getNCardsRejectsNullN() {
        assertThrows(InvalidNValueException.class, () -> service.getNCardsWithCategory(null, "CITY", "Budapest"));
        verifyNoInteractions(cardRepository);
    }

    @Test
    void getNCardsLimitsResultToN() {
        Card c1 = new Card();
        c1.setId(1);
        CardDto d1 = new CardDto();
        d1.setId(1);
        when(cardRepository.findRandomByDestinationAndCategory(eq("Budapest"), eq("CITY"), any(org.springframework.data.domain.Pageable.class)))
                .thenAnswer(invocation -> {
                    org.springframework.data.domain.Pageable pageable = invocation.getArgument(2);
                    return List.of(c1).stream().limit(pageable.getPageSize()).toList();
                });
        when(mapper.cardToDto(c1)).thenReturn(d1);

        assertEquals(List.of(d1), service.getNCardsWithCategory(1, "CITY", "Budapest"));
    }

    @Test
    void getNCardsWithoutCategoryUsesDestinationOnlySearch() {
        when(cardRepository.findRandomByDestination(eq("Budapest"), any(org.springframework.data.domain.Pageable.class)))
                .thenReturn(List.of());

        assertTrue(service.getNCardsWithCategory(3, null, "Budapest").isEmpty());
        assertTrue(service.getNCardsWithCategory(3, " ", "Budapest").isEmpty());

        verify(cardRepository, times(2))
                .findRandomByDestination(eq("Budapest"), any(org.springframework.data.domain.Pageable.class));
        verify(cardRepository, never()).findRandomByDestinationAndCategory(
                anyString(), anyString(), any(org.springframework.data.domain.Pageable.class));
    }

    @Test
    void updateChangesFieldsAndSaves() {
        Card card = new Card();
        card.setId(4);
        CardDto dto = new CardDto();
        dto.setName("New");
        dto.setCategory("HISTORY");
        dto.setLocation("Location");
        dto.setDestination("Destination");
        dto.setWebpage("page");
        dto.setDuration("2h");
        dto.setPicture("pic");
        when(cardRepository.findById(4)).thenReturn(Optional.of(card));
        when(cardRepository.save(card)).thenReturn(card);
        when(mapper.cardToDto(card)).thenReturn(dto);

        assertSame(dto, service.update(4, dto));
        assertEquals("New", card.getName());
        assertEquals("HISTORY", card.getCategory());
        assertEquals("Location", card.getLocation());
        verify(cardRepository).save(card);
    }

    @Test
    void deleteByIdDeletesFoundCard() {
        Card card = new Card();
        card.setId(9);
        when(cardRepository.findById(9)).thenReturn(Optional.of(card));

        service.deleteById(9);
        verify(cardRepository).delete(card);
    }

    @Test
    void missingCardThrowsNotFoundException() {
        when(cardRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(CardNotFoundException.class, () -> service.getById(404));
    }
}
