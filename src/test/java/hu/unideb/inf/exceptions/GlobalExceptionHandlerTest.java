package hu.unideb.inf.exceptions;

import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;

class GlobalExceptionHandlerTest {
    private final TestableGlobalExceptionHandler handler = new TestableGlobalExceptionHandler();

    @Test
    void mapsNotFoundExceptionsToStableCodes() {
        assertError("USER_NOT_FOUND", "user", handler.handleUserNotFound(new UserNotFoundException("user")));
        assertError("CARD_NOT_FOUND", "card", handler.handleCardNotFound(new CardNotFoundException("card")));
        assertError("TRIP_NOT_FOUND", "trip", handler.handleTripNotFound(new TripNotFoundException("trip")));
    }

    @Test
    void mapsInvalidCardCountToBadRequest() {
        assertError("INVALID_N_VALUE", "count",
                handler.handleInvalidCardCount(new InvalidNValueException("count")));
    }

    @Test
    void mapsDuplicateAccountFieldsToConflictCodes() {
        assertError("USERNAME_ALREADY_TAKEN", "username",
                handler.handleUsernameAlreadyTaken(new UsernameAlreadyTakenException("username")));
        assertError("EMAIL_ALREADY_TAKEN", "email",
                handler.handleEmailAlreadyTaken(new EmailAlreadyTakenException("email")));
    }

    @Test
    void mapsPasswordAndResetTokenFailures() {
        assertError("INCORRECT_PASSWORD", "password",
                handler.handleIncorrectPassword(new IncorrectPasswordException("password")));
        assertError("INVALID_PASSWORD_RESET_TOKEN", "token",
                handler.handleInvalidToken(new InvalidPasswordResetTokenException("token")));
    }

    @Test
    void hidesDetailsForInvalidArgumentsAndDataConflicts() {
        assertError("INVALID_REQUEST", "Invalid request data.",
                handler.handleInvalidArgument(new IllegalArgumentException("private details")));
        assertError("DATA_CONFLICT", "The operation conflicts with existing data.",
                handler.handleDataConflict(new DataIntegrityViolationException("private details")));
    }

    @Test
    void mapsUnexpectedExceptionToGenericInternalError() {
        assertError("INTERNAL_ERROR", "Unexpected error occurred",
                handler.handleGeneric(new IllegalStateException("private details")));
    }

    @Test
    void formatsValidationErrorsInSortedOrder() throws Exception {
        ValidationTarget target = new ValidationTarget();
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(target, "request");
        bindingResult.rejectValue("zField", "invalid", "last error");
        bindingResult.rejectValue("aField", "invalid", "first error");
        MethodArgumentNotValidException exception = new MethodArgumentNotValidException(
                new MethodParameter(GlobalExceptionHandlerTest.class.getDeclaredMethod(
                        "assertError", String.class, String.class,
                        GlobalExceptionHandler.ErrorResponse.class), 0),
                bindingResult);

        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                exception, HttpStatus.BAD_REQUEST);
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("VALIDATION_ERROR", body.getCode());
        assertEquals("aField: first error; zField: last error", body.getMessage());
    }

    @Test
    void mapsUnreadableRequestBodyToInvalidJson() {
        HttpMessageNotReadableException exception = new HttpMessageNotReadableException(
                "bad json", new MockHttpInputMessage("not json".getBytes(StandardCharsets.UTF_8)));

        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                exception, HttpStatus.BAD_REQUEST);
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals("INVALID_JSON", body.getCode());
        assertEquals("The request body is missing or contains invalid JSON.", body.getMessage());
    }

    @Test
    void usesStatusCodeAndErrorResponseDetailForFrameworkErrors() {
        ResponseStatusException exception = new ResponseStatusException(
                HttpStatus.NOT_FOUND, "resource missing");

        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                exception, HttpStatus.NOT_FOUND);
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals("NOT_FOUND", body.getCode());
        assertEquals("resource missing", body.getMessage());
    }

    @Test
    void usesStatusReasonWhenFrameworkErrorHasNoDetail() {
        ResponseStatusException exception = new ResponseStatusException(HttpStatus.BAD_REQUEST);

        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                exception, HttpStatus.BAD_REQUEST);
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals("BAD_REQUEST", body.getCode());
        assertEquals(HttpStatus.BAD_REQUEST.getReasonPhrase(), body.getMessage());
    }

    @Test
    void normalizesServerErrorsToGenericMessage() {
        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                new IllegalStateException("sensitive"), HttpStatus.INTERNAL_SERVER_ERROR);
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals("INTERNAL_ERROR", body.getCode());
        assertEquals("Unexpected error occurred", body.getMessage());
    }

    @Test
    void fallsBackWhenHttpStatusCodeIsUnknown() {
        ResponseEntity<Object> response = handler.invokeHandleExceptionInternal(
                new Exception("failure"), HttpStatusCode.valueOf(499));
        GlobalExceptionHandler.ErrorResponse body =
                assertInstanceOf(GlobalExceptionHandler.ErrorResponse.class, response.getBody());

        assertEquals("HTTP_ERROR", body.getCode());
        assertEquals("Request failed.", body.getMessage());
    }

    private static class TestableGlobalExceptionHandler extends GlobalExceptionHandler {
        ResponseEntity<Object> invokeHandleExceptionInternal(Exception exception, HttpStatus status) {
            return super.handleExceptionInternal(exception, null, new HttpHeaders(), status,
                    new ServletWebRequest(new MockHttpServletRequest()));
        }

        ResponseEntity<Object> invokeHandleExceptionInternal(
                Exception exception, org.springframework.http.HttpStatusCode status) {
            return super.handleExceptionInternal(exception, null, new HttpHeaders(), status,
                    new ServletWebRequest(new MockHttpServletRequest()));
        }
    }

    private static void assertError(String code, String message,
                                    GlobalExceptionHandler.ErrorResponse response) {
        assertEquals(code, response.getCode());
        assertEquals(message, response.getMessage());
    }

    @SuppressWarnings("unused")
    private static class ValidationTarget {
        public String getaField() {
            return "";
        }

        public String getzField() {
            return "";
        }
    }
}
