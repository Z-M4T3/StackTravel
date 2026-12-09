package hu.unideb.inf.model.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TripMemberDto {
    private Integer userId;
    private String username;
    private String email;
    private String permissionLevel;
}
