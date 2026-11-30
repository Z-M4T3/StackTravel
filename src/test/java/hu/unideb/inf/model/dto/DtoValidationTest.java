package hu.unideb.inf.model.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class DtoValidationTest {
    private static Validator validator;
    private static ValidatorFactory validatorFactory;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidatorFactory() {
        validatorFactory.close();
    }

    @Test
    void userDtoRequiresUsernameEmailPasswordAndPastBirthDate() {
        UserDto dto = new UserDto(null, " ", "not-an-email", "", LocalDate.now().plusDays(1), null);

        Set<String> violations = validator.validate(dto).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());

        assertTrue(violations.containsAll(Set.of("username", "email", "password", "birthDate")));
    }

    @Test
    void cardDtoRequiresNameLocationAndDestinationAndEnforcesSize() {
        CardDto dto = new CardDto(null, "", null, "x".repeat(256), " ", " ",
                null, null, null, null);

        Set<String> violations = validator.validate(dto).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());

        assertTrue(violations.containsAll(Set.of("name", "category", "location", "destination")));
    }

    @Test
    void categoryDtoRequiresNameAndEnforcesLengths() {
        CategoryDto dto = new CategoryDto(" ", "x".repeat(256));
        Set<String> violations = validator.validate(dto).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());

        assertTrue(violations.containsAll(Set.of("name", "photo")));
    }

    @Test
    void addCardRequestRequiresCardDay() {
        AddCardRequest request = new AddCardRequest(null, null, null, null, null);

        assertEquals(Set.of("cardDay"), validator.validate(request).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet()));
    }

    @Test
    void tripCardDtoRequiresIdsAndCardDay() {
        TripCardDto dto = new TripCardDto(null, null, null, null, null);

        assertEquals(Set.of("tripId", "cardId", "cardDay"), validator.validate(dto).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet()));
    }

    @Test
    void userTripDtoRequiresIdsAndKnownPermissionLevel() {
        UserTripDto dto = new UserTripDto(null, null, "admin");
        Set<String> violations = validator.validate(dto).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());

        assertTrue(violations.containsAll(Set.of("userId", "tripId", "permissionLevel")));
        assertEquals(1, violations.stream()
                .filter(violation -> "permissionLevel".equals(violation)).count());
    }

    @Test
    void loginAndChangePasswordRequestsRequireNonBlankValues() {
        LoginRequest login = new LoginRequest("", " ");
        ChangePasswordRequest changePassword = new ChangePasswordRequest("", " ");

        assertEquals(Set.of("usernameOrEmail", "password"), validator.validate(login).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet()));
        assertEquals(Set.of("password", "newPassword"), validator.validate(changePassword).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet()));
    }

    @Test
    void profileUpdateValidatesOptionalFieldsWhenProvided() {
        ProfileUpdateRequest request = new ProfileUpdateRequest(
                "x".repeat(256), "not-an-email", LocalDate.now().plusDays(1), "x".repeat(256));
        Set<String> violations = validator.validate(request).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());

        assertTrue(violations.containsAll(Set.of("username", "email", "birthDate", "picture")));
    }

    @Test
    void passwordRequestToStringsDoNotRevealSecrets() {
        assertFalse(new LoginRequest("alice", "login-secret").toString().contains("login-secret"));
        assertFalse(new ChangePasswordRequest("old-secret", "new-secret").toString().contains("old-secret"));
        assertFalse(new ChangePasswordRequest("old-secret", "new-secret").toString().contains("new-secret"));
    }
}
