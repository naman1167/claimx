variable "name_prefix" {
  type = string
}

variable "image_retention_count" {
  type    = number
  default = 20
}

variable "scan_on_push" {
  type    = bool
  default = true
}

variable "tags" {
  type    = map(string)
  default = {}
}
