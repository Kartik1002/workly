/** Every successful JSON response wraps its payload in `data`. */
export interface ApiSuccessResponse<T> {
  data: T;
}
