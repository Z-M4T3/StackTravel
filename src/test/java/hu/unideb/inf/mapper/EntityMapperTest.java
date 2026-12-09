package hu.unideb.inf.mapper;

import hu.unideb.inf.model.dto.CardDto;
import hu.unideb.inf.model.dto.CategoryDto;
import hu.unideb.inf.model.dto.TripCardDto;
import hu.unideb.inf.model.dto.TripDto;
import hu.unideb.inf.model.dto.UserDto;
import hu.unideb.inf.model.dto.UserTripDto;
import hu.unideb.inf.model.entity.Card;
import hu.unideb.inf.model.entity.Category;
import hu.unideb.inf.model.entity.Trip;
import hu.unideb.inf.model.entity.TripCard;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.model.entity.UserTrip;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class EntityMapperTest {
    private final EntityMapperImpl mapper = new EntityMapperImpl();

    @Test
    void mapsUserBothDirectionsWithoutExposingPasswordHash() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        user.setEmail("alice@example.com");
        user.setPasswordHash("secret-hash");
        user.setBirthDate(LocalDate.of(2000, 1, 1));
        user.setPicture("avatar.png");

        UserDto dto = mapper.userToDto(user);
        assertEquals(3, dto.getId());
        assertEquals("alice", dto.getUsername());
        assertEquals("alice@example.com", dto.getEmail());
        assertNull(dto.getPassword());
        assertEquals(user.getBirthDate(), dto.getBirthDate());
        assertEquals("avatar.png", dto.getPicture());

        User mappedUser = mapper.dtoToUser(dto);
        assertNull(mappedUser.getId());
        assertNull(mappedUser.getPasswordHash());
        assertEquals(user.getUsername(), mappedUser.getUsername());
        assertEquals(user.getEmail(), mappedUser.getEmail());
        assertEquals(user.getBirthDate(), mappedUser.getBirthDate());
        assertEquals(user.getPicture(), mappedUser.getPicture());
    }

    @Test
    void mapsTripBothDirections() {
        Trip trip = new Trip();
        trip.setId(4);
        trip.setName("Parizsi utazas");
        trip.setPublicKey("public");
        trip.setStartDate(LocalDateTime.of(2026, 6, 1, 10, 0));
        trip.setEndDate(LocalDateTime.of(2026, 6, 3, 10, 0));
        trip.setCreatedAt(LocalDateTime.of(2026, 5, 1, 10, 0));

        TripDto dto = mapper.tripToDto(trip);
        assertEquals(trip.getId(), dto.getId());
        assertEquals(trip.getName(), dto.getName());
        assertEquals(trip.getPublicKey(), dto.getPublicKey());
        assertEquals(trip.getStartDate(), dto.getStartDate());
        assertEquals(trip.getEndDate(), dto.getEndDate());
        assertEquals(trip.getCreatedAt(), dto.getCreatedAt());

        Trip mappedTrip = mapper.dtoToTrip(dto);
        assertNull(mappedTrip.getId());
        assertEquals(trip.getName(), mappedTrip.getName());
        assertEquals(trip.getPublicKey(), mappedTrip.getPublicKey());
        assertEquals(trip.getCreatedAt(), mappedTrip.getCreatedAt());
    }

    @Test
    void mapsCardBothDirections() {
        Card card = new Card();
        card.setId(5);
        card.setName("Museum");
        card.setDescription("Art");
        card.setCategory("CULTURE");
        card.setLocation("Center");
        card.setDestination("Paris");
        card.setWebpage("https://example.com");
        card.setDuration("2h");
        card.setPicture("museum.png");
        card.setCreatedAt(LocalDateTime.of(2026, 5, 1, 9, 0));

        CardDto dto = mapper.cardToDto(card);
        assertEquals(card.getId(), dto.getId());
        assertEquals(card.getName(), dto.getName());
        assertEquals(card.getDescription(), dto.getDescription());
        assertEquals(card.getCategory(), dto.getCategory());
        assertEquals(card.getLocation(), dto.getLocation());
        assertEquals(card.getDestination(), dto.getDestination());
        assertEquals(card.getWebpage(), dto.getWebpage());
        assertEquals(card.getDuration(), dto.getDuration());
        assertEquals(card.getPicture(), dto.getPicture());
        assertEquals(card.getCreatedAt(), dto.getCreatedAt());

        Card mappedCard = mapper.dtoToCard(dto);
        assertNull(mappedCard.getId());
        assertEquals(card.getName(), mappedCard.getName());
        assertEquals(card.getDescription(), mappedCard.getDescription());
        assertEquals(card.getPicture(), mappedCard.getPicture());
    }

    @Test
    void mapsCategoryBothDirections() {
        Category category = new Category("CULTURE", "culture.png");

        CategoryDto dto = mapper.categoryToDto(category);
        assertEquals(category.getName(), dto.getName());
        assertEquals(category.getPhoto(), dto.getPhoto());

        Category mappedCategory = mapper.dtoToCategory(dto);
        assertEquals(category.getName(), mappedCategory.getName());
        assertEquals(category.getPhoto(), mappedCategory.getPhoto());
    }

    @Test
    void mapsUserTripCompositeIdToDtoAndBack() {
        UserTrip userTrip = new UserTrip();
        userTrip.setId(new UserTrip.Id(15, 8));
        userTrip.setPermissionLevel("EDITOR");

        UserTripDto dto = mapper.userTripToDto(userTrip);
        assertEquals(8, dto.getUserId());
        assertEquals(15, dto.getTripId());
        assertEquals("EDITOR", dto.getPermissionLevel());

        UserTrip mapped = mapper.dtoToUserTrip(dto);
        assertEquals(15, mapped.getId().getTripId());
        assertEquals(8, mapped.getId().getUserId());
        assertEquals("EDITOR", mapped.getPermissionLevel());
        assertNull(mapped.getUser());
        assertNull(mapped.getTrip());
    }

    @Test
    void mapsTripCardCompositeIdToDtoAndBack() {
        TripCard tripCard = new TripCard();
        tripCard.setId(new TripCard.Id(15, 9));
        tripCard.setCardDay(2);
        tripCard.setStartTime(LocalDateTime.of(2026, 6, 2, 11, 0));
        tripCard.setDuration(90);

        TripCardDto dto = mapper.tripCardToDto(tripCard);
        assertEquals(15, dto.getTripId());
        assertEquals(9, dto.getCardId());
        assertEquals(2, dto.getCardDay());
        assertEquals(tripCard.getStartTime(), dto.getStartTime());
        assertEquals(90, dto.getDuration());

        TripCard mapped = mapper.dtoToTripCard(dto);
        assertEquals(15, mapped.getId().getTripId());
        assertEquals(9, mapped.getId().getCardId());
        assertEquals(2, mapped.getCardDay());
        assertNull(mapped.getTrip());
        assertNull(mapped.getCard());
    }

    @Test
    void handlesNullCompositeIds() {
        UserTrip userTrip = new UserTrip();
        userTrip.setId(null);
        UserTripDto userTripDto = mapper.userTripToDto(userTrip);
        assertNull(userTripDto.getTripId());
        assertNull(userTripDto.getUserId());
        assertNull(mapper.userTripDtoToId(null));

        TripCard tripCard = new TripCard();
        tripCard.setId(null);
        TripCardDto tripCardDto = mapper.tripCardToDto(tripCard);
        assertNull(tripCardDto.getTripId());
        assertNull(tripCardDto.getCardId());
        assertNull(mapper.tripCardDtoToId(null));
    }

    @Test
    void returnsNullWhenMappingNullInput() {
        assertNull(mapper.userToDto(null));
        assertNull(mapper.dtoToUser(null));
        assertNull(mapper.tripToDto(null));
        assertNull(mapper.dtoToTrip(null));
        assertNull(mapper.cardToDto(null));
        assertNull(mapper.dtoToCard(null));
        assertNull(mapper.categoryToDto(null));
        assertNull(mapper.dtoToCategory(null));
        assertNull(mapper.userTripToDto(null));
        assertNull(mapper.dtoToUserTrip(null));
        assertNull(mapper.tripCardToDto(null));
        assertNull(mapper.dtoToTripCard(null));
    }
}
