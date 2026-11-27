idf_component_register(
    SRCS "xpt2046.c" "ili9341.c"
    INCLUDE_DIRS "include"
    REQUIRES driver esp_driver_gpio esp_driver_spi
)