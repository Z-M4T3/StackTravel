package hu.unideb.inf.controller;

import hu.unideb.inf.model.dto.CategoryDto;

import hu.unideb.inf.service.CategoryService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;


@RestController
@RequiredArgsConstructor
@SecurityRequirement(name = "bearerAuth")
@RequestMapping(value = "/api/categories", produces = MediaType.APPLICATION_JSON_VALUE)
public class CategoryRestController {
    private final CategoryService categoryService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryDto addCategory(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CategoryDto request) {
        return categoryService.addCategory(request);
    }

    @GetMapping("/{name}")
    public String getPhotoOfCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String name) {
        return categoryService.getPhotoOfCategory(name);
    }

    @GetMapping
    public List<CategoryDto> getAllCategories(@AuthenticationPrincipal Jwt jwt) {
        return categoryService.getAllCategories();
    }

    @PutMapping("/{name}/photo/{path}")
    public CategoryDto updatePhotoForCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String name, @PathVariable String path) {
        return categoryService.updatePhotoForCategory(name, path);
    }

    @DeleteMapping("/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteByName(@AuthenticationPrincipal Jwt jwt, @PathVariable String name) {
        categoryService.deleteByName(name);
    }

}
