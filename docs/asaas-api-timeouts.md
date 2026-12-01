# Asaas API request deadlines

Every Asaas request (payment link creation and deactivation, and the payment
lookup used to sync a charge) has a 15-second AbortSignal deadline. Network
errors are normalized to avoid exposing upstream exception details.

A timed-out link creation may still have succeeded at Asaas. That is harmless:
the link's URL was never saved, so nobody can pay it. **Gerar link de
pagamento** on the payments page creates a new link and claims the charge only
if it is still unlinked.
