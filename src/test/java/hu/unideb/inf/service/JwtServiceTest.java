package hu.unideb.inf.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;

import java.util.Objects;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtServiceTest {
    @Mock
    private JwtEncoder jwtEncoder;

    @Test
    void issueTokenUsesUserIdAsSubjectAndReturnsEncodedValue() {
        Jwt jwt = org.mockito.Mockito.mock(Jwt.class);
        when(jwt.getTokenValue()).thenReturn("encoded-jwt");
        when(jwtEncoder.encode(any(JwtEncoderParameters.class))).thenReturn(jwt);
        JwtService service = new JwtService(jwtEncoder);

        String result = service.issueToken(42);

        assertEquals("encoded-jwt", result);
        ArgumentCaptor<JwtEncoderParameters> captor =
                ArgumentCaptor.forClass(JwtEncoderParameters.class);
        verify(jwtEncoder).encode(captor.capture());
        JwtEncoderParameters parameters = Objects.requireNonNull(captor.getValue());
        assertEquals("42", parameters.getClaims().getSubject());
        assertEquals("JWT", Objects.requireNonNull(parameters.getJwsHeader()).getType());
    }
}
