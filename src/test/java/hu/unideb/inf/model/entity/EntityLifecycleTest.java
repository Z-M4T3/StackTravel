package hu.unideb.inf.model.entity;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class EntityLifecycleTest {

    @Test
    void prePersistSetsMissingCreatedAtForUserTripAndCard() {
        User user = new User();
        Trip trip = new Trip();
        Card card = new Card();

        LocalDateTime before = LocalDateTime.now();
        ReflectionTestUtils.invokeMethod(user, "setCreatedAtIfMissing");
        ReflectionTestUtils.invokeMethod(trip, "setCreatedAtIfMissing");
        ReflectionTestUtils.invokeMethod(card, "setCreatedAtIfMissing");
        LocalDateTime after = LocalDateTime.now();

        assertNotNull(user.getCreatedAt());
        assertNotNull(trip.getCreatedAt());
        assertNotNull(card.getCreatedAt());
        assertFalse(user.getCreatedAt().isBefore(before));
        assertFalse(user.getCreatedAt().isAfter(after));
        assertFalse(trip.getCreatedAt().isBefore(before));
        assertFalse(trip.getCreatedAt().isAfter(after));
        assertFalse(card.getCreatedAt().isBefore(before));
        assertFalse(card.getCreatedAt().isAfter(after));
    }

    @Test
    void prePersistPreservesExistingCreatedAt() {
        LocalDateTime existing = LocalDateTime.of(2020, 1, 2, 3, 4);
        User user = new User();
        Trip trip = new Trip();
        Card card = new Card();
        user.setCreatedAt(existing);
        trip.setCreatedAt(existing);
        card.setCreatedAt(existing);

        ReflectionTestUtils.invokeMethod(user, "setCreatedAtIfMissing");
        ReflectionTestUtils.invokeMethod(trip, "setCreatedAtIfMissing");
        ReflectionTestUtils.invokeMethod(card, "setCreatedAtIfMissing");

        assertEquals(existing, user.getCreatedAt());
        assertEquals(existing, trip.getCreatedAt());
        assertEquals(existing, card.getCreatedAt());
    }

    @Test
    void calculateAgeReturnsZeroForMissingBirthDateAndAgeOtherwise() {
        User user = new User();
        Object[] missingBirthDate = {null};

        Integer missingAge = ReflectionTestUtils.invokeMethod(
                user, "calculateAge", missingBirthDate);
        Integer age = ReflectionTestUtils.invokeMethod(
                user, "calculateAge", LocalDate.now().minusYears(25));

        assertEquals(Integer.valueOf(0), missingAge);
        assertEquals(Integer.valueOf(25), age);
    }
}
