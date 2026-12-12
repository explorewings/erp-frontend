import SearchModal from '../../appcomponents/search-modal.jsx'
import { fetchClients } from '../api.js'

export default function ClientSearchModal(props) {
  return (
    <SearchModal
      {...props}
      noun="clients"
      searchBy="name, email, or phone number"
      fetchItems={fetchClients}
      getTitle={(client) => client.name}
      getSubtitle={(client) => [client.email, client.phoneNumber].filter(Boolean).join(' · ') || 'No contact details'}
    />
  )
}
