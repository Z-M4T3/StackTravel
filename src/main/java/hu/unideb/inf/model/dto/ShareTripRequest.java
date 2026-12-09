package hu.unideb.inf.model.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ShareTripRequest {
    @NotBlank
    private String usernameOrEmail;

    @NotBlank
    @Pattern(regexp = "OWNER|EDITOR|VIEWER")
    private String permissionLevel;
}
