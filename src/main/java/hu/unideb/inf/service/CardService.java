package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.CardNotFoundException;
import hu.unideb.inf.exceptions.InvalidNValueException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.repository.CardRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.stereotype.Service;
import hu.unideb.inf.model.entity.Card;
import hu.unideb.inf.model.dto.CardDto;

import java.util.List;


@Service
@Transactional
public class CardService {
    private final CardRepository cardRepository;
    private final EntityMapper mapper;
    private final MessageSource messageSource;

    public CardService(
            CardRepository cardRepository,
            EntityMapper mapper,
            MessageSource messageSource) {
        this.cardRepository = cardRepository;
        this.mapper = mapper;
        this.messageSource = messageSource;
    }

    public CardDto create(CardDto dto) {
        Card card = mapper.dtoToCard(dto);

        Card saved = cardRepository.save(card);
        return mapper.cardToDto(saved);
    }

    // Duplikátum jelenleg bent marad
    @Transactional
    public Card getOrCreateEntity(Integer cardId, CardDto newCard) {
        if (cardId != null) {
            return findCardOrThrow(cardId);
        }
        if (newCard == null) {
            throw new IllegalArgumentException(message("card.data-required"));
        }
        return cardRepository.save(mapper.dtoToCard(newCard));
    }

    @Transactional(readOnly = true)
    public CardDto getById(Integer id){
        return mapper.cardToDto(findCardOrThrow(id));
    }

    @Transactional(readOnly = true)
    public List<CardDto> getNCardsWithCategory(Integer n, String category, String destination) {
        if (n == null || n < 1) {
            throw new InvalidNValueException(
                    message("card.n-value.invalid", n));
        }

        Pageable limit = PageRequest.of(0, n);

        List<Card> cards = (category == null || category.isBlank())
                ? cardRepository.findRandomByDestination(destination, limit)
                : cardRepository.findRandomByDestinationAndCategory(destination, category, limit);

        return cards.stream().map(mapper::cardToDto).toList();
    }

    public CardDto update(Integer id, CardDto dto) {
        Card card = findCardOrThrow(id);

        card.setName(dto.getName());
        card.setCategory(dto.getCategory());
        card.setLocation(dto.getLocation());
        card.setDestination(dto.getDestination());
        card.setWebpage(dto.getWebpage());
        card.setDuration(dto.getDuration());
        card.setPicture(dto.getPicture());

        Card saved = cardRepository.save(card);
        return mapper.cardToDto(saved);
    }

    public void deleteById(Integer id) {
        Card card = findCardOrThrow(id);
        cardRepository.delete(card);
    }

    // helpers
    private String message(String code, Object... arguments){
        return messageSource.getMessage(code, arguments, LocaleContextHolder.getLocale());
    }

    private Card findCardOrThrow(Integer id) {
        return cardRepository.findById(id)
                .orElseThrow(() ->
                    new CardNotFoundException(message("card.not-found", id)));
    }
}
