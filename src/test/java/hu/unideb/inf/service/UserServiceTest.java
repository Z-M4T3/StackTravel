package hu.unideb.inf.service;

import hu.unideb.inf.exceptions.EmailAlreadyTakenException;
import hu.unideb.inf.exceptions.IncorrectPasswordException;
import hu.unideb.inf.exceptions.UserNotFoundException;
import hu.unideb.inf.exceptions.UsernameAlreadyTakenException;
import hu.unideb.inf.mapper.EntityMapper;
import hu.unideb.inf.model.dto.LoginRequest;
import hu.unideb.inf.model.dto.ProfileUpdateRequest;
import hu.unideb.inf.model.dto.UserDto;
import hu.unideb.inf.model.entity.User;
import hu.unideb.inf.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.MessageSource;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {
    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock MessageSource messageSource;
    @Mock EntityMapper mapper;
    @Mock PasswordManagementService passwordManagementService;
    @Mock JwtService jwtService;

    private UserService service;

    @BeforeEach
    void setUp() {
        service = new UserService(userRepository, passwordEncoder, messageSource,
                mapper, passwordManagementService, jwtService);
        lenient().when(messageSource.getMessage(anyString(), any(Object[].class), any(Locale.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void registerEncodesPasswordAndSavesUser() {
        UserDto dto = new UserDto();
        dto.setUsername("alice");
        dto.setEmail("alice@example.com");
        dto.setPassword("secret");
        User mapped = new User();
        User saved = new User();
        saved.setId(10);
        UserDto result = new UserDto();
        result.setId(10);
        when(userRepository.existsByUsername("alice")).thenReturn(false);
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(mapper.dtoToUser(dto)).thenReturn(mapped);
        when(passwordEncoder.encode("secret")).thenReturn("encoded");
        when(userRepository.save(mapped)).thenReturn(saved);
        when(mapper.userToDto(saved)).thenReturn(result);

        assertSame(result, service.register(dto));
        assertEquals("encoded", mapped.getPasswordHash());
    }





    @Test
    void getProfileMapsFoundUser() {
        User user = new User();
        user.setId(3);
        UserDto dto = new UserDto();
        dto.setId(3);
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(mapper.userToDto(user)).thenReturn(dto);

        assertSame(dto, service.getProfile(3));
    }

    @Test
    void updateProfileUpdatesFieldsAndSaves() {
        User user = new User();
        user.setId(3);
        user.setUsername("old");
        user.setEmail("old@example.com");
        ProfileUpdateRequest dto = new ProfileUpdateRequest(
                "new", "new@example.com", LocalDate.of(2000, 1, 1), "pic.png");
        UserDto result = new UserDto();
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.existsByUsername("new")).thenReturn(false);
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(userRepository.save(user)).thenReturn(user);
        when(mapper.userToDto(user)).thenReturn(result);

        assertSame(result, service.updateProfile(3, dto));
        assertEquals("new", user.getUsername());
        assertEquals("new@example.com", user.getEmail());
        assertEquals("old@example.com", user.getLastEmail());
        assertEquals(LocalDate.of(2000, 1, 1), user.getBirthDate());
        assertEquals("pic.png", user.getPicture());
        assertNotNull(user.getLastEmailChange());
    }

    @Test
    void updateProfileWithNullFieldsLeavesOptionalValuesUnchanged() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        user.setEmail("alice@example.com");
        UserDto result = new UserDto();
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);
        when(mapper.userToDto(user)).thenReturn(result);

        assertSame(result, service.updateProfile(3, new ProfileUpdateRequest(null, null, null, null)));

        assertEquals("alice", user.getUsername());
        assertEquals("alice@example.com", user.getEmail());
        verify(userRepository, never()).existsByUsername(anyString());
        verify(userRepository, never()).existsByEmail(anyString());
    }

    @Test
    void updateProfileIgnoresBlankUsernameAndEmail() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        user.setEmail("alice@example.com");
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);
        when(mapper.userToDto(user)).thenReturn(new UserDto());

        service.updateProfile(3, new ProfileUpdateRequest(" ", "", null, null));

        assertEquals("alice", user.getUsername());
        assertEquals("alice@example.com", user.getEmail());
        verify(userRepository, never()).existsByUsername(anyString());
        verify(userRepository, never()).existsByEmail(anyString());
    }

    @Test
    void updateProfileIgnoresUsernameAndEmailThatMatchExistingValues() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        user.setEmail("alice@example.com");
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);
        when(mapper.userToDto(user)).thenReturn(new UserDto());

        service.updateProfile(3,
                new ProfileUpdateRequest("alice", "ALICE@EXAMPLE.COM", null, null));

        assertNull(user.getLastEmail());
        assertNull(user.getLastEmailChange());
        verify(userRepository, never()).existsByUsername(anyString());
        verify(userRepository, never()).existsByEmail(anyString());
    }





    @Test
    void changePasswordDelegatesToPasswordManagementService() {
        service.changePassword(3, "old", "new");
        verify(passwordManagementService).changePassword(3, "old", "new");
    }

    @Test
    void resetPasswordDelegatesToPasswordManagementService() {
        service.resetPassword("token", "new");
        verify(passwordManagementService).resetPassword("token", "new");
    }

    @Test
    void requestPasswordResetDelegatesAndReturnsResult() {
        when(passwordManagementService.requestPasswordReset("a@example.com")).thenReturn("accepted");
        assertEquals("accepted", service.requestPasswordReset("a@example.com"));
    }

    @Test
    void deleteByIdDeletesFoundUser() {
        User user = new User();
        user.setId(3);
        when(userRepository.findById(3)).thenReturn(Optional.of(user));

        service.deleteById(3);
        verify(userRepository).delete(user);
    }

    @Test
    void loginByUsernameIssuesToken() {
        User user = new User();
        user.setId(12);
        user.setPasswordHash("hash");
        LoginRequest request = new LoginRequest("alice", "secret");
        when(userRepository.findByUsername("alice")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("secret", "hash")).thenReturn(true);
        when(userRepository.save(user)).thenReturn(user);
        when(jwtService.issueToken(12)).thenReturn("jwt-token");

        assertEquals("jwt-token", service.login(request));
        assertNotNull(user.getLastLogin());
    }

    @Test
    void loginFallsBackToEmailAndRejectsBadPassword() {
        LoginRequest request = new LoginRequest("alice@example.com", "bad");
        when(userRepository.findByUsername("alice@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(new User()));
        when(passwordEncoder.matches(anyString(), isNull())).thenReturn(false);

        assertThrows(IncorrectPasswordException.class, () -> service.login(request));
    }

    @Test
    void loginRejectsUnknownUsernameAndEmail() {
        LoginRequest request = new LoginRequest("unknown", "bad");
        when(userRepository.findByUsername("unknown")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("unknown")).thenReturn(Optional.empty());

        assertThrows(IncorrectPasswordException.class, () -> service.login(request));

        verify(passwordEncoder, never()).matches(anyString(), anyString());
        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(jwtService);
    }

    @Test
    void missingUserThrowsNotFoundException() {
        when(userRepository.findById(404)).thenReturn(Optional.empty());
        assertThrows(UserNotFoundException.class, () -> service.getProfile(404));
    }

    @Test
    void registerRejectsTakenUsername() {
        UserDto dto = new UserDto();
        dto.setUsername("alice");
        dto.setEmail("alice@example.com");
        when(userRepository.existsByUsername("alice")).thenReturn(true);

        UsernameAlreadyTakenException ex = assertThrows(UsernameAlreadyTakenException.class,
                () -> service.register(dto));

        assertEquals("user.username.taken", ex.getMessage());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void registerRejectsTakenEmail() {
        UserDto dto = new UserDto();
        dto.setUsername("alice");
        dto.setEmail("alice@example.com");
        when(userRepository.existsByUsername("alice")).thenReturn(false);
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);

        EmailAlreadyTakenException ex = assertThrows(EmailAlreadyTakenException.class,
                () -> service.register(dto));

        assertEquals("user.email.already-registered", ex.getMessage());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void updateProfileRejectsUsernameAlreadyTaken() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.existsByUsername("other")).thenReturn(true);

        UsernameAlreadyTakenException ex = assertThrows(UsernameAlreadyTakenException.class,
                () -> service.updateProfile(3, new ProfileUpdateRequest("other", null, null, null)));

        assertEquals("user.username.taken", ex.getMessage());
        assertEquals("alice", user.getUsername());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void updateProfileRejectsEmailAlreadyTaken() {
        User user = new User();
        user.setId(3);
        user.setUsername("alice");
        user.setEmail("alice@example.com");
        when(userRepository.findById(3)).thenReturn(Optional.of(user));
        when(userRepository.existsByEmail("other@example.com")).thenReturn(true);

        EmailAlreadyTakenException ex = assertThrows(EmailAlreadyTakenException.class,
                () -> service.updateProfile(3,
                        new ProfileUpdateRequest(null, "other@example.com", null, null)));

        assertEquals("user.email.taken", ex.getMessage());
        assertEquals("alice@example.com", user.getEmail());
        verify(userRepository, never()).save(any(User.class));
    }

}
