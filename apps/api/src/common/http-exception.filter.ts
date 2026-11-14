import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { InvalidTransitionError } from '../orders/order-state';

/** Maps domain InvalidTransitionError → 409 so clients can resync on double taps and races. */
@Catch(InvalidTransitionError)
export class InvalidTransitionFilter implements ExceptionFilter {
  catch(err: InvalidTransitionError, host: ArgumentsHost) {
    host
      .switchToHttp()
      .getResponse()
      .status(409)
      .json({ statusCode: 409, error: 'INVALID_TRANSITION', currentStatus: err.from, message: err.message });
  }
}
