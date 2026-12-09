package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.ChangePasswordRequest;
import hu.unideb.inf.model.dto.LoginRequest;
import hu.unideb.inf.model.dto.ProfileUpdateRequest;
import hu.unideb.inf.model.dto.ShareTripRequest;
import hu.unideb.inf.model.dto.TripMemberDto;
import hu.unideb.inf.model.dto.UserDto;
import hu.unideb.inf.model.dto.UserTripDto;
import hu.unideb.inf.service.UserService;
import hu.unideb.inf.service.UserTripService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserRestControllerTest {
    @Mock UserService userService;
    @Mock UserTripService userTripService;

    private UserRestController controller;
    private final Jwt jwt = Jwt.withTokenValue("token").header("alg", "none").subject("42").build();

    @BeforeEach
    void setUp() {
        controller = new UserRestController(userService, userTripService);
    }

    @Test
    void registerReturnsRegisteredUser() {
        UserDto request = new UserDto();
        UserDto result = new UserDto();
        when(userService.register(request)).thenReturn(result);

        assertSame(result, controller.register(request));
        verify(userService).register(request);
    }

    @Test
    void loginReturnsIssuedToken() {
        LoginRequest request = new LoginRequest("alice", "secret");
        when(userService.login(request)).thenReturn("jwt-token");

        assertEquals("jwt-token", controller.login(request));
        verify(userService).login(request);
    }

    @Test
    void addTripToUserPassesPathIdsToService() {
        UserTripDto result = new UserTripDto();
        when(userTripService.addTripToUser(7, 5)).thenReturn(result);

        assertSame(result, controller.addTripToUser(jwt, 7, 5));
        verify(userTripService).addTripToUser(7, 5);
    }

    @Test
    void meUsesAuthenticatedSubjectAsUserId() {
        UserDto result = new UserDto();
        when(userService.getProfile(42)).thenReturn(result);

        assertSame(result, controller.me(jwt));
        verify(userService).getProfile(42);
    }

    @Test
    void getUserTripPassesPathIdsToService() {
        UserTripDto result = new UserTripDto();
        when(userTripService.getUserTrip(7, 5)).thenReturn(result);

        assertSame(result, controller.getUserTrip(jwt, 7, 5));
        verify(userTripService).getUserTrip(7, 5);
    }

    @Test
    void getAllUserTripReturnsAssignmentsFromService() {
        List<UserTripDto> result = List.of(new UserTripDto());
        when(userTripService.getAllUserTrip(7)).thenReturn(result);

        assertSame(result, controller.getAllUserTrip(jwt, 7));
        verify(userTripService).getAllUserTrip(7);
    }

    @Test
    void updateProfileUsesAuthenticatedSubjectAndRequest() {
        ProfileUpdateRequest request = new ProfileUpdateRequest();
        UserDto result = new UserDto();
        when(userService.updateProfile(42, request)).thenReturn(result);

        assertSame(result, controller.updateProfile(jwt, request));
        verify(userService).updateProfile(42, request);
    }

    @Test
    void modifyPermissionLevelPassesPathValues() {
        UserTripDto result = new UserTripDto();
        when(userTripService.modifyPermissionLevelOnTrip(7, 5, "EDITOR")).thenReturn(result);

        assertSame(result, controller.modifyPermissionLevelOnTrip(jwt, 7, 5, "EDITOR"));
        verify(userTripService).modifyPermissionLevelOnTrip(7, 5, "EDITOR");
    }

    @Test
    void requestPasswordResetReturnsServiceResponse() {
        when(userService.requestPasswordReset("alice@example.com")).thenReturn("accepted");

        assertEquals("accepted", controller.requestPasswordReset("alice@example.com"));
        verify(userService).requestPasswordReset("alice@example.com");
    }

    @Test
    void resetPasswordPassesTokenAndNewPassword() {
        controller.resetPassword("reset-token", "new-password");

        verify(userService).resetPassword("reset-token", "new-password");
    }

    @Test
    void changePasswordUsesAuthenticatedSubjectAndRequestPasswords() {
        ChangePasswordRequest request = new ChangePasswordRequest("old-password", "new-password");

        controller.changePassword(jwt, request);

        verify(userService).changePassword(42, "old-password", "new-password");
    }

    @Test
    void deleteTripFromUserPassesPathIds() {
        controller.deleteTripFromUser(jwt, 7, 5);

        verify(userTripService).deleteTripFromUser(7, 5);
    }

    @Test
    void shareTripPassesIdentifierAndPermission() {
        ShareTripRequest request = new ShareTripRequest("alice@example.com", "EDITOR");
        TripMemberDto result = new TripMemberDto(7, "alice", "alice@example.com", "EDITOR");
        when(userTripService.shareTripByIdentifier(5, "alice@example.com", "EDITOR")).thenReturn(result);

        assertSame(result, controller.shareTripByIdentifier(jwt, 5, request));
        verify(userTripService).shareTripByIdentifier(5, "alice@example.com", "EDITOR");
    }

    @Test
    void getTripMembersDelegatesTripId() {
        List<TripMemberDto> result = List.of(new TripMemberDto(7, "alice", "alice@example.com", "VIEWER"));
        when(userTripService.getTripMembers(5)).thenReturn(result);

        assertSame(result, controller.getTripMembers(jwt, 5));
        verify(userTripService).getTripMembers(5);
    }

    @Test
    void removeTripMemberDelegatesIdentifier() {
        controller.removeTripMemberByIdentifier(jwt, 5, "alice@example.com");

        verify(userTripService).removeTripMemberByIdentifier(5, "alice@example.com");
    }

    @Test
    void deleteAccountUsesAuthenticatedSubject() {
        controller.deleteAccount(jwt);

        verify(userService).deleteById(42);
    }
}
